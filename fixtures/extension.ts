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
    const isHeaded = process.env.HEADED === "true" || process.env.HEADED === "1";
    const context = await chromium.launchPersistentContext("", {
      headless: !isHeaded,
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
