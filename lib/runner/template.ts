export function buildTestFile(opts: {
  testName: string;
  startUrl: string;
  navigationSteps: string;
  useBridge: boolean;
  extensionPath: string;
  authStoragePath: string;
  testBody: string;
}): string {
  return `
import { test, expect } from "../../fixtures/extension";
import { enableBridge, waitForBridge, bridgeCommand, selectLocation, selectApp } from "../../helpers/bridge";

test("${opts.testName.replace(/"/g, '\\"')}", async ({ page, extensionId }) => {
  // Navigate to start URL
  await page.goto("${opts.startUrl}");
  await page.waitForLoadState("networkidle");

${opts.useBridge ? `  // Wait for iframe and enable bridge
  await page.waitForSelector("iframe", { timeout: 15000 });
  await enableBridge(page, extensionId);
  await waitForBridge(page);
` : ""}
  // Test body
  ${opts.testBody.split("\\n").join("\\n  ")}
});
`;
}
