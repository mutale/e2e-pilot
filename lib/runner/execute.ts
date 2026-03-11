import { prisma } from "@/lib/db";
import { buildTestFile } from "./template";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

type RunEventCallback = (event: {
  type: "test-start" | "test-pass" | "test-fail" | "test-error" | "run-complete";
  testCaseId: string;
  runId: string;
  message?: string;
}) => void;

export async function executeRun(
  targetType: "test" | "section" | "scope" | "block",
  targetId: string,
  headed: boolean,
  onEvent: RunEventCallback,
): Promise<void> {
  const testCases = await collectTestCases(targetType, targetId);
  const readyTests = testCases.filter((tc) => tc.codeStatus === "ready" && tc.generatedCode);

  if (readyTests.length === 0) {
    onEvent({ type: "run-complete", testCaseId: "", runId: "", message: "No tests ready to run" });
    return;
  }

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const tmpDir = path.join(process.cwd(), "tests", ".tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  for (const tc of readyTests) {
    const section = tc.section;
    const scope = section.scope;
    const block = scope.block;

    const run = await prisma.testRun.create({
      data: { testCaseId: tc.id, status: "running" },
    });

    onEvent({ type: "test-start", testCaseId: tc.id, runId: run.id });

    const testFile = buildTestFile({
      testName: tc.name,
      startUrl: block.startUrl,
      navigationSteps: scope.navigationSteps,
      useBridge: scope.useBridge,
      extensionPath: scope.extensionPath || settings?.defaultExtensionPath || "",
      authStoragePath: block.authStoragePath,
      testBody: tc.generatedCode,
    });

    const tmpFilePath = path.join(tmpDir, `${run.id}.spec.ts`);
    fs.writeFileSync(tmpFilePath, testFile);

    try {
      const result = await runPlaywright(tmpFilePath, headed);
      const status = result.exitCode === 0 ? "passed" : "failed";

      await prisma.testRun.update({
        where: { id: run.id },
        data: {
          status,
          errorMessage: result.stderr,
          log: result.stdout,
          finishedAt: new Date(),
        },
      });

      onEvent({
        type: status === "passed" ? "test-pass" : "test-fail",
        testCaseId: tc.id,
        runId: run.id,
        message: status === "failed" ? result.stderr.slice(0, 500) : undefined,
      });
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
        message: error.message,
      });
    } finally {
      try { fs.unlinkSync(tmpFilePath); } catch {}
    }

    // Prune old runs (keep last 20)
    const oldRuns = await prisma.testRun.findMany({
      where: { testCaseId: tc.id },
      orderBy: { startedAt: "desc" },
      skip: 20,
    });
    if (oldRuns.length > 0) {
      await prisma.testRun.deleteMany({
        where: { id: { in: oldRuns.map((r) => r.id) } },
      });
    }
  }

  onEvent({ type: "run-complete", testCaseId: "", runId: "", message: "All tests completed" });
}

function runPlaywright(specPath: string, headed: boolean): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const args = ["playwright", "test", specPath, "--reporter=list"];
    if (headed) args.push("--headed");

    const proc = spawn("npx", args, {
      cwd: process.cwd(),
      env: { ...process.env },
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d) => { stdout += d.toString(); });
    proc.stderr.on("data", (d) => { stderr += d.toString(); });

    proc.on("close", (code) => {
      resolve({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}

async function collectTestCases(targetType: string, targetId: string) {
  switch (targetType) {
    case "test": {
      const tc = await prisma.testCase.findUnique({
        where: { id: targetId },
        include: { section: { include: { scope: { include: { block: true } } } } },
      });
      return tc ? [tc] : [];
    }
    case "section":
      return prisma.testCase.findMany({
        where: { sectionId: targetId },
        include: { section: { include: { scope: { include: { block: true } } } } },
        orderBy: { order: "asc" },
      });
    case "scope":
      return prisma.testCase.findMany({
        where: { section: { scopeId: targetId } },
        include: { section: { include: { scope: { include: { block: true } } } } },
        orderBy: { order: "asc" },
      });
    case "block":
      return prisma.testCase.findMany({
        where: { section: { scope: { blockId: targetId } } },
        include: { section: { include: { scope: { include: { block: true } } } } },
        orderBy: { order: "asc" },
      });
    default:
      return [];
  }
}
