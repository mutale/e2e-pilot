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
