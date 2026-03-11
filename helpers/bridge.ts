import type { Page } from "@playwright/test";

/**
 * Enable the bridge by navigating to the extension popup and clicking the toggle.
 */
export async function enableBridge(page: Page, extensionId: string): Promise<void> {
  const currentUrl = page.url();

  // Open popup in same tab
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.waitForSelector("#toggleBtn");

  const btnText = await page.textContent("#toggleBtn");
  if (btnText?.trim() === "Enable Bridge") {
    await page.click("#toggleBtn");
    // Wait for status to change
    await page.waitForSelector(".status-pill.active");
  }

  // Navigate back
  await page.goto(currentUrl);
  await page.waitForLoadState("domcontentloaded");
}

/**
 * Wait for the bridge marker element to appear in the page.
 */
export async function waitForBridge(page: Page, timeout = 10_000): Promise<void> {
  await page.waitForSelector("#__mcp_iframe_bridge__", {
    state: "attached",
    timeout,
  });
}

/**
 * Send a bridge command to an iframe and return the result.
 */
export async function bridgeCommand(
  page: Page,
  action: string,
  params: Record<string, unknown> = {},
  frameIndex = 0,
  timeout = 10_000,
): Promise<unknown> {
  return await page.evaluate(
    ({ action, params, frameIndex, timeout }) => {
      return new Promise((resolve, reject) => {
        const cmdId = `cmd_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const timer = setTimeout(() => {
          window.removeEventListener("message", handler);
          reject(new Error(`Bridge command '${action}' timed out after ${timeout}ms`));
        }, timeout);

        function handler(e: MessageEvent) {
          if (e.data?.type === "__mcp_bridge_result" && e.data.cmdId === cmdId) {
            window.removeEventListener("message", handler);
            clearTimeout(timer);
            resolve(e.data.result);
          }
        }

        window.addEventListener("message", handler);
        window.postMessage(
          {
            type: "__mcp_bridge_cmd",
            cmdId,
            command: { action, frameIndex, ...params },
          },
          "*",
        );
      });
    },
    { action, params, frameIndex, timeout },
  );
}

/**
 * Open the waffle menu and click on an application by name.
 */
export async function selectApp(page: Page, appName: string): Promise<void> {
  // Click the waffle menu button (top-left)
  // Selector may need adjustment based on actual DOM
  await page.click('[data-testid="waffle-menu"], .waffle-menu, [aria-label="App launcher"]');
  await page.waitForTimeout(500);

  // Click the app tile by name
  await page.click(`text="${appName}"`);

  // Wait for navigation to the app's permalink
  await page.waitForURL(/.*/, { waitUntil: "domcontentloaded" });
}

/**
 * Select a location from the locations dropdown.
 */
export async function selectLocation(page: Page, locationName: string): Promise<void> {
  // Click the locations dropdown (top-right)
  // Selector may need adjustment based on actual DOM
  await page.click('[data-testid="location-dropdown"], .location-dropdown, [aria-label="Location"]');
  await page.waitForTimeout(500);

  // Click the location by name
  await page.click(`text="${locationName}"`);

  // Wait for page to settle after location change
  await page.waitForLoadState("networkidle");
}
