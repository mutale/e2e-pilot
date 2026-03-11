# saasmbs E2E Testing Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create a Playwright-based E2E test suite that loads the iframe-bridge-extension, authenticates against demo.saasmbs.com, navigates the workspace UI, enables the bridge, and verifies bridge commands work inside the iframe-hosted application.

**Architecture:** Standalone Playwright project using persistent browser context to load the unpacked Chrome extension. Auth state is captured once via manual login and replayed. Tests communicate with iframes via postMessage using the same protocol the extension's content script expects (`__mcp_bridge_cmd` / `__mcp_bridge_result`).

**Tech Stack:** Playwright, TypeScript, dotenv

---

### Task 1: Initialize Project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `.env`

**Step 1: Create package.json**

```json
{
  "name": "saasmbs-e2e",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "test": "npx playwright test",
    "test:headed": "npx playwright test --headed",
    "auth:setup": "npx tsx auth/setup-auth.ts"
  },
  "devDependencies": {
    "@playwright/test": "^1.50.0",
    "dotenv": "^16.4.0",
    "tsx": "^4.7.0"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["**/*.ts"]
}
```

**Step 3: Create .gitignore**

```
node_modules/
auth/storage-state.json
.env
test-results/
playwright-report/
dist/
```

**Step 4: Create .env.example**

```env
BASE_URL=https://demo.saasmbs.com
APP_NAME=
LOCATION_NAME=
EXTENSION_PATH=../iframe-bridge-extension
```

**Step 5: Create .env (local copy)**

```env
BASE_URL=https://demo.saasmbs.com
APP_NAME=
LOCATION_NAME=
EXTENSION_PATH=../iframe-bridge-extension
```

**Step 6: Install dependencies**

Run: `npm install`

**Step 7: Install Playwright browsers**

Run: `npx playwright install chromium`

**Step 8: Commit**

```bash
git add package.json tsconfig.json .gitignore .env.example
git commit -m "chore: initialize project with Playwright and TypeScript"
```

---

### Task 2: Create Playwright Config

**Files:**
- Create: `playwright.config.ts`

**Step 1: Create playwright.config.ts**

```ts
import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";
import path from "path";

dotenv.config();

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [["html", { open: "never" }], ["list"]],
  use: {
    baseURL: process.env.BASE_URL,
    trace: "on-first-retry",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {},
    },
  ],
});
```

Note: The actual browser launch (persistent context + extension) is handled by the custom fixture in Task 4, not by Playwright config's `use` block.

**Step 2: Commit**

```bash
git add playwright.config.ts
git commit -m "chore: add Playwright config"
```

---

### Task 3: Create Auth Setup Script

**Files:**
- Create: `auth/setup-auth.ts`

**Step 1: Create the auth setup script**

```ts
import { chromium } from "playwright";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const EXTENSION_PATH = path.resolve(process.env.EXTENSION_PATH || "../iframe-bridge-extension");
const BASE_URL = process.env.BASE_URL || "https://demo.saasmbs.com";
const STORAGE_STATE_PATH = path.join(__dirname, "storage-state.json");

async function setupAuth() {
  console.log("Launching browser for manual authentication...");
  console.log(`Extension: ${EXTENSION_PATH}`);
  console.log(`Target: ${BASE_URL}`);

  const context = await chromium.launchPersistentContext("", {
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
    ],
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto(BASE_URL);

  console.log("\n>>> Please log in via Azure AD in the browser window.");
  console.log(">>> Once you see the workspace dashboard, press Enter here to save auth state.\n");

  // Wait for user to press Enter in the terminal
  await new Promise<void>((resolve) => {
    process.stdin.once("data", () => resolve());
  });

  // Save cookies and localStorage
  const cookies = await context.cookies();
  const origins = [new URL(BASE_URL).origin];

  // Grab localStorage from the main page
  const localStorage = await page.evaluate(() => {
    const items: Record<string, string> = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i)!;
      items[key] = window.localStorage.getItem(key)!;
    }
    return items;
  });

  const storageState = {
    cookies,
    origins: [
      {
        origin: origins[0],
        localStorage: Object.entries(localStorage).map(([name, value]) => ({
          name,
          value,
        })),
      },
    ],
  };

  fs.writeFileSync(STORAGE_STATE_PATH, JSON.stringify(storageState, null, 2));
  console.log(`Auth state saved to ${STORAGE_STATE_PATH}`);

  await context.close();
}

setupAuth().catch((err) => {
  console.error("Auth setup failed:", err);
  process.exit(1);
});
```

**Step 2: Verify auth directory exists**

Run: `mkdir -p auth`

**Step 3: Commit**

```bash
git add auth/setup-auth.ts
git commit -m "feat: add auth setup script for manual Azure AD login"
```

---

### Task 4: Create Custom Playwright Fixture

**Files:**
- Create: `fixtures/extension.ts`

**Step 1: Create the custom fixture**

This fixture launches a persistent Chrome context with the extension loaded and auth state restored. It also discovers the extension ID for popup interaction.

```ts
import { test as base, chromium, type BrowserContext, type Page } from "@playwright/test";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const EXTENSION_PATH = path.resolve(process.env.EXTENSION_PATH || "../iframe-bridge-extension");
const STORAGE_STATE_PATH = path.join(__dirname, "..", "auth", "storage-state.json");

export type ExtensionFixtures = {
  context: BrowserContext;
  extensionId: string;
  page: Page;
};

export const test = base.extend<ExtensionFixtures>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext("", {
      headless: false,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    // Restore auth state if available
    if (fs.existsSync(STORAGE_STATE_PATH)) {
      const state = JSON.parse(fs.readFileSync(STORAGE_STATE_PATH, "utf-8"));
      if (state.cookies?.length) {
        await context.addCookies(state.cookies);
      }
    }

    await use(context);
    await context.close();
  },

  extensionId: async ({ context }, use) => {
    // Wait for service worker to register — this gives us the extension ID
    let [background] = context.serviceWorkers();
    if (!background) {
      background = await context.waitForEvent("serviceworker");
    }
    const extensionId = background.url().split("/")[2];
    await use(extensionId);
  },

  page: async ({ context }, use) => {
    // Restore localStorage from storage state
    if (fs.existsSync(STORAGE_STATE_PATH)) {
      const state = JSON.parse(fs.readFileSync(STORAGE_STATE_PATH, "utf-8"));
      if (state.origins?.length) {
        const page = await context.newPage();
        for (const origin of state.origins) {
          await page.goto(origin.origin);
          await page.evaluate((items: Array<{ name: string; value: string }>) => {
            for (const { name, value } of items) {
              window.localStorage.setItem(name, value);
            }
          }, origin.localStorage || []);
        }
        await use(page);
        return;
      }
    }
    const page = await context.newPage();
    await use(page);
  },
});

export { expect } from "@playwright/test";
```

**Step 2: Commit**

```bash
git add fixtures/extension.ts
git commit -m "feat: add custom Playwright fixture with extension and auth support"
```

---

### Task 5: Create Bridge Helper

**Files:**
- Create: `helpers/bridge.ts`

**Step 1: Create the bridge helper**

```ts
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
```

**Step 2: Commit**

```bash
git add helpers/bridge.ts
git commit -m "feat: add bridge helper functions for navigation and iframe commands"
```

---

### Task 6: Write Bridge Verification Tests

**Files:**
- Create: `tests/bridge-verification.spec.ts`

**Step 1: Write the test file**

```ts
import { test, expect } from "../fixtures/extension";
import {
  enableBridge,
  waitForBridge,
  bridgeCommand,
  selectLocation,
  selectApp,
} from "../helpers/bridge";
import dotenv from "dotenv";

dotenv.config();

const APP_NAME = process.env.APP_NAME || "";
const LOCATION_NAME = process.env.LOCATION_NAME || "";
const BASE_URL = process.env.BASE_URL || "https://demo.saasmbs.com";

test.describe("Bridge Verification", () => {
  test.beforeEach(async ({ page, extensionId }) => {
    // Navigate to workspace
    await page.goto(BASE_URL);
    await page.waitForLoadState("networkidle");

    // Select location if configured
    if (LOCATION_NAME) {
      await selectLocation(page, LOCATION_NAME);
    }

    // Launch app if configured
    if (APP_NAME) {
      await selectApp(page, APP_NAME);
    }

    // Wait for iframe to appear
    await page.waitForSelector("iframe", { timeout: 15_000 });

    // Enable bridge
    await enableBridge(page, extensionId);
    await waitForBridge(page);
  });

  test("bridge activates and detects iframes", async ({ page, extensionId }) => {
    // Verify bridge marker exists
    const marker = await page.$("#__mcp_iframe_bridge__");
    expect(marker).not.toBeNull();
  });

  test("getText — reads text from iframe", async ({ page }) => {
    const result = (await bridgeCommand(page, "getText", {
      selector: "body",
    })) as { text?: string; error?: string };

    expect(result.error).toBeUndefined();
    expect(result.text).toBeTruthy();
    expect(typeof result.text).toBe("string");
  });

  test("querySelector — finds elements in iframe", async ({ page }) => {
    const result = (await bridgeCommand(page, "querySelector", {
      selector: "body",
    })) as { found?: boolean; error?: string };

    expect(result.error).toBeUndefined();
    expect(result.found).toBe(true);
  });

  test("querySelectorAll — queries multiple elements", async ({ page }) => {
    const result = (await bridgeCommand(page, "querySelectorAll", {
      selector: "*",
    })) as { count?: number; error?: string };

    expect(result.error).toBeUndefined();
    expect(result.count).toBeGreaterThan(0);
  });

  test("snapshot — captures DOM snapshot", async ({ page }) => {
    const result = (await bridgeCommand(page, "snapshot", {})) as {
      html?: string;
      error?: string;
    };

    expect(result.error).toBeUndefined();
    expect(result.html).toBeTruthy();
    expect(result.html).toContain("<");
  });

  test("getTitle — reads iframe document title", async ({ page }) => {
    const result = (await bridgeCommand(page, "getTitle", {})) as {
      title?: string;
      error?: string;
    };

    expect(result.error).toBeUndefined();
    expect(typeof result.title).toBe("string");
  });

  test("getUrl — reads iframe URL", async ({ page }) => {
    const result = (await bridgeCommand(page, "getUrl", {})) as {
      url?: string;
      error?: string;
    };

    expect(result.error).toBeUndefined();
    expect(result.url).toBeTruthy();
    expect(result.url).toContain("http");
  });

  test("evaluate — executes JS in iframe context", async ({ page }) => {
    const result = (await bridgeCommand(page, "evaluate", {
      expression: "document.title",
    })) as { result?: unknown; error?: string };

    expect(result.error).toBeUndefined();
    expect(typeof result.result).toBe("string");
  });

  test("exists — checks if element exists in iframe", async ({ page }) => {
    const result = (await bridgeCommand(page, "exists", {
      selector: "body",
    })) as { exists?: boolean; error?: string };

    expect(result.error).toBeUndefined();
    expect(result.exists).toBe(true);
  });

  test("isVisible — checks element visibility in iframe", async ({ page }) => {
    const result = (await bridgeCommand(page, "isVisible", {
      selector: "body",
    })) as { visible?: boolean; error?: string };

    expect(result.error).toBeUndefined();
    expect(result.visible).toBe(true);
  });
});
```

**Step 2: Run tests to verify they load (will fail without auth, but should compile)**

Run: `npx playwright test --list`
Expected: Lists all test names without errors.

**Step 3: Commit**

```bash
git add tests/bridge-verification.spec.ts
git commit -m "feat: add bridge verification test suite"
```

---

### Task 7: First Manual Run

**Step 1: Set up auth**

Run: `npm run auth:setup`

Action: Log in to Azure AD in the browser. Press Enter once you see the workspace dashboard.

**Step 2: Fill in .env**

Update `.env` with a real `APP_NAME` and `LOCATION_NAME` (user will provide these).

**Step 3: Run tests headed**

Run: `npm run test:headed`

**Step 4: Observe and fix selectors**

The waffle menu and location dropdown selectors in `helpers/bridge.ts` are best-guesses. During this first run, inspect the actual DOM and update selectors to match. Common adjustments:
- Waffle menu trigger button selector
- Location dropdown trigger selector
- App tile identification (text match vs data attribute)

**Step 5: Commit selector fixes**

```bash
git add helpers/bridge.ts
git commit -m "fix: update workspace UI selectors from manual inspection"
```

---

### Task 8: Add README

**Files:**
- Create: `README.md`

**Step 1: Create README**

```markdown
# saasmbs E2E Tests

Playwright E2E tests for the saasmbs workspace application using [iframe-bridge-extension](../iframe-bridge-extension) for cross-origin iframe interaction.

## Setup

1. Install dependencies:
   ```bash
   npm install
   npx playwright install chromium
   ```

2. Copy `.env.example` to `.env` and fill in your values.

3. Run auth setup (one-time, or when session expires):
   ```bash
   npm run auth:setup
   ```
   Log in via Azure AD in the browser window, then press Enter in the terminal.

## Running Tests

```bash
# Headed (visible browser)
npm run test:headed

# Default
npm test
```

## Adding App-Specific Tests

Create a new file in `tests/` importing from the shared fixtures:

```ts
import { test, expect } from "../fixtures/extension";
import { bridgeCommand } from "../helpers/bridge";

test("my app-specific flow", async ({ page }) => {
  // ...
});
```
```

**Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with setup and usage instructions"
```
