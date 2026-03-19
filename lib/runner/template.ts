export function buildTestFile(opts: {
  testName: string;
  startUrl: string;
  navigationSteps: string;
  useBridge: boolean;
  extensionPath: string;
  authStoragePath: string;
  postLoginUrl?: string;
  testBody: string;
  steps?: Array<{ name: string; generatedCode: string }>;
}): string {
  const stepsBlock =
    opts.steps && opts.steps.length > 0
      ? opts.steps
          .map(
            (s) =>
              `  await test.step("${s.name.replace(/"/g, '\\"')}", async () => {\n    ${s.generatedCode.split("\n").join("\n    ")}\n  });`,
          )
          .join("\n\n")
      : `  // Test body\n  ${opts.testBody.split("\\n").join("\\n  ")}`;

  // Use the extension fixture only when bridge is needed
  // Otherwise use standard Playwright test (no extension dependency)
  if (opts.useBridge) {
    return `
import { test, expect } from "../../fixtures/extension";
import { enableBridge, waitForBridge, bridgeCommand, selectLocation, selectApp } from "../../helpers/bridge";

test("${opts.testName.replace(/"/g, '\\"')}", async ({ page, extensionId }) => {
  // Navigate to start URL
  await page.goto("${opts.startUrl}");
  await page.waitForLoadState("networkidle");

${opts.authStoragePath && opts.postLoginUrl ? `  // Auth fallback: if cookies didn't auto-login, try direct navigation to post-login URL
  if (page.url().includes("login") || page.url().includes("signin") || page.url().includes("auth")) {
    await page.goto("${opts.postLoginUrl}");
    await page.waitForLoadState("networkidle");
  }
` : ""}
  // Wait for iframe and enable bridge
  await page.waitForSelector("iframe", { timeout: 15000 });
  await enableBridge(page, extensionId);
  await waitForBridge(page);

${stepsBlock}
});
`;
  }

  // Standard Playwright test — no extension, no bridge
  return `
import { test, expect } from "@playwright/test";

test("${opts.testName.replace(/"/g, '\\"')}", async ({ page }) => {
  // Navigate to start URL
  await page.goto("${opts.startUrl}");
  await page.waitForLoadState("networkidle");

${opts.authStoragePath && opts.postLoginUrl ? `  // Auth fallback: if cookies didn't auto-login, try direct navigation to post-login URL
  if (page.url().includes("login") || page.url().includes("signin") || page.url().includes("auth")) {
    await page.goto("${opts.postLoginUrl}");
    await page.waitForLoadState("networkidle");
  }
` : ""}
${stepsBlock}
});
`;
}
