import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

export async function POST(req: Request) {
  const { blockId } = await req.json();

  const block = await prisma.testBlock.findUnique({ where: { id: blockId } });
  if (!block) return NextResponse.json({ error: "Block not found" }, { status: 404 });
  if (!block.startUrl) return NextResponse.json({ error: "Block has no start URL configured" }, { status: 400 });

  // Determine storage path
  const authDir = path.join(process.cwd(), "auth");
  if (!fs.existsSync(authDir)) fs.mkdirSync(authDir, { recursive: true });
  const storagePath = path.join(authDir, `${blockId}-storage-state.json`);

  // Get settings for extension path (needed if auth page uses iframes)
  const settings = await prisma.settings.findFirst();
  const extensionPath = settings?.defaultExtensionPath
    ? path.resolve(process.cwd(), settings.defaultExtensionPath)
    : "";

  // Launch browser for manual auth — this runs in background
  const { chromium } = await import("playwright");

  const launchArgs: string[] = [];
  if (extensionPath && fs.existsSync(extensionPath)) {
    launchArgs.push(`--disable-extensions-except=${extensionPath}`);
    launchArgs.push(`--load-extension=${extensionPath}`);
  }

  // We can't block the API response waiting for user login,
  // so we launch the browser and set up a polling mechanism
  const context = await chromium.launchPersistentContext("", {
    headless: false,
    args: launchArgs,
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto(block.startUrl);

  // Inject a helper script that adds a floating "Save Auth" button
  await page.evaluate(() => {
    const btn = document.createElement("button");
    btn.textContent = "✓ Save Auth & Close";
    btn.style.cssText = `
      position: fixed; bottom: 20px; right: 20px; z-index: 999999;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: white; border: none; padding: 12px 24px;
      border-radius: 12px; font-size: 16px; font-weight: 600;
      cursor: pointer; box-shadow: 0 4px 20px rgba(99,102,241,0.4);
      transition: all 0.2s;
    `;
    btn.onmouseenter = () => { btn.style.transform = "scale(1.05)"; };
    btn.onmouseleave = () => { btn.style.transform = "scale(1)"; };
    btn.onclick = () => {
      (window as any).__e2ePilotAuthDone = true;
      btn.textContent = "Saving...";
      btn.style.opacity = "0.7";
    };
    document.body.appendChild(btn);
  });

  // Poll for the button click
  const pollInterval = setInterval(async () => {
    try {
      const done = await page.evaluate(() => (window as any).__e2ePilotAuthDone === true);
      if (done) {
        clearInterval(pollInterval);

        // Capture auth state
        const cookies = await context.cookies();
        const origin = new URL(block.startUrl).origin;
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
          origins: [{
            origin,
            localStorage: Object.entries(localStorage).map(([name, value]) => ({ name, value })),
          }],
        };

        fs.writeFileSync(storagePath, JSON.stringify(storageState, null, 2));

        // Update block with auth storage path
        await prisma.testBlock.update({
          where: { id: blockId },
          data: { authStoragePath: storagePath },
        });

        await context.close();
      }
    } catch {
      // Browser was closed manually
      clearInterval(pollInterval);
    }
  }, 1000);

  // Also handle browser close without saving
  context.on("close", () => {
    clearInterval(pollInterval);
  });

  return NextResponse.json({
    message: "Browser launched. Log in and click 'Save Auth & Close' when done.",
    storagePath,
  });
}
