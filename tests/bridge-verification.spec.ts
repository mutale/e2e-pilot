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
