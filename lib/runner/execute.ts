import { prisma } from "@/lib/db";
import { sendNotifications } from "@/lib/notifications";
import { generateTestCode } from "@/lib/ai/generate";
import { getRunner } from "./registry";
import fs from "fs";
import path from "path";

type RunEventCallback = (event: {
  type: "run-start" | "test-start" | "test-pass" | "test-fail" | "test-error" | "run-complete";
  testCaseId: string;
  runId: string;
  blockId?: string;
  message?: string;
  total?: number;
}) => void;

export async function executeRun(
  targetType: "test" | "section" | "scope" | "block",
  targetId: string,
  headed: boolean,
  onEvent: RunEventCallback,
  skipAuth?: boolean,
  runMode?: "all" | "functional" | "security",
): Promise<void> {
  const testCases = await collectTestCases(targetType, targetId);

  // Auto-generate code for tests that have descriptions but no code
  const needsGeneration = testCases.filter(
    (tc) => tc.codeStatus !== "ready" && !tc.generatedCode && tc.freeText?.trim(),
  );
  for (const tc of needsGeneration) {
    try {
      await generateTestCode(tc.id);
    } catch {
      // Generation failed — skip this test, don't block others
    }
  }

  // Re-fetch test cases after generation
  const updatedTestCases = needsGeneration.length > 0
    ? await collectTestCases(targetType, targetId)
    : testCases;

  const readyTests = updatedTestCases.filter((tc) => {
    const hasReadySteps = ((tc as any).steps || []).some((s: any) => s.codeStatus === "ready" && s.generatedCode);
    return (tc.codeStatus === "ready" && tc.generatedCode) || hasReadySteps;
  });

  // Filter by run mode: functional (default) excludes security tests
  const mode = runMode || "functional";
  const filteredTests = mode === "all"
    ? readyTests
    : readyTests.filter(tc => {
        const scopeMode = (tc.section.scope as any).testMode || "functional";
        if (mode === "functional") return scopeMode !== "security";
        if (mode === "security") return scopeMode === "security";
        return true;
      });

  if (filteredTests.length === 0) {
    onEvent({ type: "run-complete", testCaseId: "", runId: "", message: "No tests ready to run. Add descriptions to your tests first." });
    return;
  }

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const tmpDir = path.join(process.cwd(), "tests", ".tmp");
  const artifactsBase = path.join(process.cwd(), "tests", ".artifacts");
  await fs.promises.mkdir(tmpDir, { recursive: true });

  const runner = getRunner("playwright");

  // ── Smart Sequencing ──
  // 1. Sort tests: no-auth scopes first, then auth-required scopes
  // 2. Run an auth verification test before auth-requiring tests
  // 3. If auth verification fails, skip all auth-dependent tests
  //
  // A test needs auth if:
  // - The block has authRequired=true AND
  // - The scope's navigationSteps mention login/auth/dashboard (implying post-login pages) AND
  // - The test code doesn't ONLY check the landing page
  //
  // A test does NOT need auth if:
  // - skipAuth is true
  // - block.authRequired is false
  // - The scope has navigationSteps empty or only navigates to the start URL
  // - The test code only does page.goto(startUrl) checks (landing page tests)

  function testNeedsAuth(tc: typeof filteredTests[0]): boolean {
    if (skipAuth) return false;
    if (!tc.section.scope.block.authRequired) return false;
    // Note: we check even when authStoragePath is empty —
    // tests that NEED auth should be flagged regardless of whether auth is configured.
    // If auth is not configured, these tests will be skipped by the auth gate.

    const scope = tc.section.scope;
    const code = tc.generatedCode || "";

    // If scope has navigation steps that imply post-login context, it needs auth
    const navSteps = (scope.navigationSteps || "").toLowerCase();
    if (navSteps.includes("login") || navSteps.includes("dashboard") || navSteps.includes("after auth")) {
      return true;
    }

    // If test code navigates beyond the start URL, it likely needs auth
    const startUrl = tc.section.scope.block.startUrl;
    const gotos = code.match(/page\.goto\(["']([^"']+)["']\)/g) || [];
    const onlyStartUrl = gotos.every(g => g.includes(startUrl));
    if (gotos.length > 0 && onlyStartUrl) {
      // Test only navigates to the landing page — doesn't need auth
      return false;
    }

    // If test uses bridge commands, it needs auth (post-login functionality)
    if (code.includes("bridgeCommand") || code.includes("enableBridge")) {
      return true;
    }

    // Default: if block requires auth, assume the test needs it
    // unless the code is simple enough to not need it
    return navSteps.length > 0;
  }

  // Sort tests by estimated complexity — simple checks first, complex interactions last
  function estimateComplexity(tc: typeof filteredTests[0]): number {
    const code = tc.generatedCode || "";
    let score = 0;
    // Simple page load / static checks = low score
    if (code.includes("page.goto") && !code.includes("click") && !code.includes("fill")) score += 1;
    // Interactions = medium
    if (code.includes("click") || code.includes("fill")) score += 3;
    // Bridge commands = high
    if (code.includes("bridgeCommand") || code.includes("enableBridge")) score += 5;
    // Multiple navigations = higher
    score += (code.match(/page\.goto/g) || []).length;
    return score;
  }

  const noAuthTests = filteredTests.filter((tc) => !testNeedsAuth(tc)).sort((a, b) => estimateComplexity(a) - estimateComplexity(b));
  const authTests = filteredTests.filter((tc) => testNeedsAuth(tc)).sort((a, b) => estimateComplexity(a) - estimateComplexity(b));

  console.log(`[E2E Runner] ${filteredTests.length} ready tests (mode=${mode}): ${noAuthTests.length} no-auth, ${authTests.length} auth-required`);
  for (const tc of noAuthTests) console.log(`  [NO-AUTH] ${tc.name}`);
  for (const tc of authTests) console.log(`  [AUTH] ${tc.name}`);

  // Notify user if only running a subset due to missing auth
  if (authTests.length > 0 && noAuthTests.length > 0) {
    const firstBlock = filteredTests[0]?.section?.scope?.block;
    if (firstBlock && !firstBlock.authStoragePath) {
      onEvent({
        type: "run-complete",
        testCaseId: "",
        runId: "",
        blockId: firstBlock.id,
        message: `Running ${noAuthTests.length} of ${filteredTests.length} tests — ${authTests.length} tests require authentication which is not configured.`,
      });
    }
  }

  // Track auth verification state per block
  const authVerified = new Map<string, boolean>();
  const authPostLoginUrls = new Map<string, string>();

  // Pre-load postLoginUrl for auth blocks
  for (const tc of authTests) {
    const block = tc.section.scope.block;
    if (!authPostLoginUrls.has(block.id) && block.authStoragePath) {
      try {
        const stateJson = JSON.parse(await fs.promises.readFile(block.authStoragePath, "utf-8"));
        if (stateJson.postLoginUrl) authPostLoginUrls.set(block.id, stateJson.postLoginUrl);
      } catch {}
    }
  }

  // Run tests in order: no-auth first, then auth-gated
  const orderedTests = [...noAuthTests, ...authTests];

  // Track which tests need auth (from the classification above)
  const authTestIds = new Set(authTests.map((t) => t.id));

  // Create ALL run records upfront with status "pending"
  // This lets the SSE count the total batch immediately
  const runMap = new Map<string, string>(); // testCaseId → runId
  for (const tc of orderedTests) {
    const run = await prisma.testRun.create({
      data: { testCaseId: tc.id, status: "pending" },
    });
    runMap.set(tc.id, run.id);
  }

  for (const tc of orderedTests) {
    const section = tc.section;
    const scope = section.scope;
    const block = scope.block;
    const requiresAuth = authTestIds.has(tc.id);

    // ── Auth Gate ──
    // Before running the first auth-requiring test for a block,
    // verify that auth actually works
    if (requiresAuth && !authVerified.has(block.id)) {
      let authOk = false;
      if (!block.authStoragePath) {
        // Auth not configured at all — skip immediately, no need to launch a browser
        authOk = false;
      } else {
        authOk = await verifyAuth(runner, block, authPostLoginUrls.get(block.id), tmpDir, artifactsBase, headed);
      }
      authVerified.set(block.id, authOk);

      if (!authOk) {
        // Check if auth is expired
        const expired = block.authExpiresAt && new Date(block.authExpiresAt) < new Date();
        const reason = expired
          ? "Authentication cookies have expired. Please reconfigure authentication."
          : block.authStoragePath
            ? "Authentication cookies are present but the application did not recognize the session. The cookies may be invalid or the session may have been revoked."
            : "Authentication is required but not configured.";

        // Skip all remaining auth tests for this block — update pre-created runs as skipped
        const blockAuthTests = authTests.filter((t) => t.section.scope.block.id === block.id);
        for (const skippedTc of blockAuthTests) {
          const skipRunId = runMap.get(skippedTc.id);
          if (skipRunId) {
            await prisma.testRun.update({
              where: { id: skipRunId },
              data: {
                status: "failed",
                errorMessage: `Skipped: ${reason}`,
                finishedAt: new Date(),
              },
            });
          }
        }
        continue; // Skip to next test (which won't be from this block's auth tests)
      }
    }

    // If this block's auth was already verified as failed, skip
    if (requiresAuth && authVerified.get(block.id) === false) {
      continue; // Already handled in the gate above
    }

    // ── Run the test ──
    const runId = runMap.get(tc.id)!;
    await prisma.testRun.update({ where: { id: runId }, data: { status: "running" } });
    const run = { id: runId };

    const artifactDir = path.join(artifactsBase, run.id);
    await fs.promises.mkdir(artifactDir, { recursive: true });

    onEvent({ type: "test-start", testCaseId: tc.id, runId: run.id, blockId: block.id });

    const readySteps = (tc as any).steps?.filter((s: any) => s.codeStatus === "ready" && s.generatedCode) || [];

    const postLoginUrl = authPostLoginUrls.get(block.id);

    const testFile = runner.buildTestFile({
      testName: tc.name,
      startUrl: block.startUrl,
      navigationSteps: scope.navigationSteps,
      useBridge: scope.useBridge,
      extensionPath: scope.extensionPath || settings?.defaultExtensionPath || "",
      authStoragePath: skipAuth ? "" : block.authStoragePath,
      postLoginUrl,
      testBody: tc.generatedCode,
      steps: readySteps.length > 0 ? readySteps.map((s: any) => ({ name: s.name, generatedCode: s.generatedCode })) : undefined,
    });

    const tmpFilePath = path.join(tmpDir, `${run.id}.spec.ts`);
    await fs.promises.writeFile(tmpFilePath, testFile);

    try {
      const result = await runner.execute({
        specPath: tmpFilePath,
        headed,
        outputDir: artifactDir,
      });
      const status = result.exitCode === 0 ? "passed" : "failed";

      await prisma.testRun.update({
        where: { id: run.id },
        data: {
          status,
          errorMessage: result.stderr,
          log: result.stdout,
          artifactsPath: artifactDir,
          finishedAt: new Date(),
        },
      });

      // Parse severity for security tests
      if (scope.testMode === "security" && tc.generatedCode) {
        const severityMatch = tc.generatedCode.match(/\/\/\s*SEVERITY:\s*(critical|high|medium|low|info)/i);
        if (severityMatch) {
          await prisma.testRun.update({
            where: { id: run.id },
            data: { severity: severityMatch[1].toLowerCase() },
          });
        }
      }

      await collectArtifacts(run.id, artifactDir);

      onEvent({
        type: status === "passed" ? "test-pass" : "test-fail",
        testCaseId: tc.id,
        runId: run.id,
        blockId: block.id,
        message: status === "failed" ? result.stderr.slice(0, 500) : undefined,
      });

      sendNotifications(block.workspaceId ?? null, {
        type: status === "passed" ? "test-pass" : "test-fail",
        testName: tc.name,
        blockName: block.name,
        status,
        message: status === "failed" ? result.stderr.slice(0, 200) : undefined,
      }).catch(console.error);
    } catch (err: unknown) {
      const error = err as Error;
      await prisma.testRun.update({
        where: { id: run.id },
        data: {
          status: "error",
          errorMessage: error.message,
          finishedAt: new Date(),
        },
      });

      onEvent({
        type: "test-error",
        testCaseId: tc.id,
        runId: run.id,
        blockId: block.id,
        message: error.message,
      });

      sendNotifications(block.workspaceId ?? null, {
        type: "test-error",
        testName: tc.name,
        blockName: block.name,
        status: "error",
        message: error.message.slice(0, 200),
      }).catch(console.error);
    } finally {
      try { await fs.promises.unlink(tmpFilePath); } catch {}
    }
  }

  // Prune old runs for all test cases (keep last 20 each)
  const testCaseIds = filteredTests.map((tc) => tc.id);
  for (const tcId of testCaseIds) {
    const oldRuns = await prisma.testRun.findMany({
      where: { testCaseId: tcId },
      orderBy: { startedAt: "desc" },
      skip: 20,
    });
    if (oldRuns.length > 0) {
      for (const oldRun of oldRuns) {
        const oldArtifactDir = path.join(artifactsBase, oldRun.id);
        await fs.promises.rm(oldArtifactDir, { recursive: true, force: true }).catch(() => {});
      }
      await prisma.testRun.deleteMany({
        where: { id: { in: oldRuns.map((r) => r.id) } },
      });
    }
  }

  onEvent({ type: "run-complete", testCaseId: "", runId: "", message: "All tests completed" });

  // Send run-complete notification
  if (filteredTests.length > 0) {
    const firstBlock = (filteredTests[0] as any).section?.scope?.block;
    if (firstBlock?.workspaceId) {
      sendNotifications(firstBlock.workspaceId, {
        type: "run-complete",
        message: `Run completed: ${filteredTests.length} test(s) executed`,
        blockName: firstBlock.name,
      }).catch(console.error);
    }
  }
}

/**
 * Verify that auth actually works for a block by navigating to the startUrl
 * and checking if we land on a logged-in page (not a login page).
 *
 * Tries multiple strategies:
 * 1. Navigate to startUrl with cookies — check if auto-redirected past login
 * 2. If still on login page, try navigating directly to postLoginUrl
 * 3. If that also fails, auth is broken
 */
async function verifyAuth(
  runner: ReturnType<typeof getRunner>,
  block: { id: string; startUrl: string; authStoragePath: string; authExpiresAt: Date | null },
  postLoginUrl: string | undefined,
  tmpDir: string,
  artifactsBase: string,
  headed: boolean,
): Promise<boolean> {
  const verifyCode = `
    // Step 1: Navigate to start URL with cookies
    await page.goto("${block.startUrl}");
    await page.waitForLoadState("networkidle");

    const isOnLoginPage = (url: string) => {
      const lower = url.toLowerCase();
      return lower.includes("login") || lower.includes("signin") || lower.includes("auth")
        || lower.includes("oauth") || lower.includes("microsoftonline") || lower.includes("accounts.google");
    };

    let authenticated = !isOnLoginPage(page.url());

    // Step 2: If still on login page, try direct navigation to post-login URL
    if (!authenticated && "${postLoginUrl || ""}") {
      await page.goto("${postLoginUrl || ""}");
      await page.waitForLoadState("networkidle");
      authenticated = !isOnLoginPage(page.url());
    }

    // Step 3: Verify we can see actual app content (not just a redirect page)
    if (authenticated) {
      // Wait a moment for any client-side redirects
      await page.waitForTimeout(2000);
      authenticated = !isOnLoginPage(page.url());
    }

    expect(authenticated).toBe(true);
  `;

  const testFile = runner.buildTestFile({
    testName: "__auth_verification__",
    startUrl: block.startUrl,
    navigationSteps: "",
    useBridge: false,
    extensionPath: "",
    authStoragePath: block.authStoragePath,
    testBody: verifyCode,
  });

  const verifyRunId = `auth-verify-${block.id}-${Date.now()}`;
  const tmpFilePath = path.join(tmpDir, `${verifyRunId}.spec.ts`);
  const artifactDir = path.join(artifactsBase, verifyRunId);

  await fs.promises.mkdir(artifactDir, { recursive: true });
  await fs.promises.writeFile(tmpFilePath, testFile);

  try {
    const result = await runner.execute({
      specPath: tmpFilePath,
      headed,
      outputDir: artifactDir,
    });
    return result.exitCode === 0;
  } catch {
    return false;
  } finally {
    try { await fs.promises.unlink(tmpFilePath); } catch {}
    try { await fs.promises.rm(artifactDir, { recursive: true, force: true }); } catch {}
  }
}

async function collectArtifacts(runId: string, artifactDir: string) {
  try {
    await fs.promises.access(artifactDir);
  } catch {
    return;
  }

  const scanDir = async (dir: string): Promise<string[]> => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...await scanDir(full));
      } else {
        files.push(full);
      }
    }
    return files;
  };

  const extToType: Record<string, string> = {
    ".png": "screenshot",
    ".jpg": "screenshot",
    ".jpeg": "screenshot",
    ".webm": "video",
    ".zip": "trace",
  };

  const files = await scanDir(artifactDir);
  for (const filePath of files) {
    const ext = path.extname(filePath).toLowerCase();
    const type = extToType[ext];
    if (!type) continue;

    await prisma.testArtifact.create({
      data: {
        runId,
        type,
        filePath,
        label: path.basename(filePath),
      },
    });
  }
}

async function collectTestCases(targetType: string, targetId: string) {
  switch (targetType) {
    case "test": {
      const tc = await prisma.testCase.findUnique({
        where: { id: targetId },
        include: { section: { include: { scope: { include: { block: true } } } }, steps: { orderBy: { order: "asc" } } },
      });
      return tc ? [tc] : [];
    }
    case "section":
      return prisma.testCase.findMany({
        where: { sectionId: targetId },
        include: { section: { include: { scope: { include: { block: true } } } }, steps: { orderBy: { order: "asc" } } },
        orderBy: { order: "asc" },
      });
    case "scope":
      return prisma.testCase.findMany({
        where: { section: { scopeId: targetId } },
        include: { section: { include: { scope: { include: { block: true } } } }, steps: { orderBy: { order: "asc" } } },
        orderBy: { order: "asc" },
      });
    case "block":
      return prisma.testCase.findMany({
        where: { section: { scope: { blockId: targetId } } },
        include: { section: { include: { scope: { include: { block: true } } } }, steps: { orderBy: { order: "asc" } } },
        orderBy: { order: "asc" },
      });
    default:
      return [];
  }
}
