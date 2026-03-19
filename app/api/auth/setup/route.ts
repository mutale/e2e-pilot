import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

// Track active browser sessions to prevent concurrent sessions per block
const activeSessions = new Map<string, { context: any; timeout: ReturnType<typeof setTimeout> }>();

export async function POST(req: Request) {
  const { blockId } = await req.json();

  const block = await prisma.testBlock.findUnique({ where: { id: blockId } });
  if (!block) return NextResponse.json({ error: "Block not found" }, { status: 404 });
  if (!block.startUrl) return NextResponse.json({ error: "Block has no start URL configured" }, { status: 400 });

  // Determine storage path
  const authDir = path.join(process.cwd(), "auth");
  if (!fs.existsSync(authDir)) fs.mkdirSync(authDir, { recursive: true });
  const storagePath = path.join(authDir, `${blockId}-storage-state.json`);

  // Get settings for extension path
  const settings = await prisma.settings.findFirst();
  const extensionPath = settings?.defaultExtensionPath
    ? path.resolve(process.cwd(), settings.defaultExtensionPath)
    : "";

  // Close any existing session for this block
  const existingSession = activeSessions.get(blockId);
  if (existingSession) {
    clearTimeout(existingSession.timeout);
    try { await existingSession.context.close(); } catch {}
    activeSessions.delete(blockId);
  }

  const { chromium } = await import("playwright");

  const launchArgs: string[] = [];
  if (extensionPath && fs.existsSync(extensionPath)) {
    launchArgs.push(`--disable-extensions-except=${extensionPath}`);
    launchArgs.push(`--load-extension=${extensionPath}`);
  }

  const context = await chromium.launchPersistentContext("", {
    headless: false,
    args: launchArgs,
  });

  const page = context.pages()[0] || (await context.newPage());
  const targetOrigin = new URL(block.startUrl).origin;

  // Open a second tab with save instructions — this tab is controlled by us,
  // not by the auth provider, so it won't be affected by MFA redirects.
  const controlPage = await context.newPage();
  await controlPage.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>E2E Pilot — Auth Setup</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: system-ui, sans-serif; background: #0f0f1a; color: #e5e5e5; display: flex; align-items: center; justify-content: center; height: 100vh; }
        .card { max-width: 480px; background: #1a1a2e; border: 1px solid #2e2e4a; border-radius: 16px; padding: 32px; text-align: center; }
        h1 { font-size: 20px; margin-bottom: 8px; color: white; }
        p { font-size: 14px; color: #8b8b99; line-height: 1.6; margin-bottom: 20px; }
        .steps { text-align: left; margin-bottom: 24px; }
        .step { display: flex; gap: 12px; margin-bottom: 12px; align-items: flex-start; }
        .num { width: 24px; height: 24px; border-radius: 50%; background: linear-gradient(135deg, #7c3aed, #6366f1); color: white; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .step-text { font-size: 13px; color: #b0b0c0; line-height: 1.5; padding-top: 2px; }
        button { background: linear-gradient(135deg, #7c3aed, #6366f1); color: white; border: none; padding: 14px 32px; border-radius: 12px; font-size: 16px; font-weight: 600; cursor: pointer; width: 100%; transition: all 0.2s; }
        button:hover { transform: scale(1.02); box-shadow: 0 4px 20px rgba(99,102,241,0.4); }
        button:disabled { opacity: 0.6; cursor: not-allowed; transform: none; box-shadow: none; }
        .status { margin-top: 16px; font-size: 13px; color: #22c55e; display: none; }
        .status.show { display: block; }
        .warning { margin-top: 12px; font-size: 12px; color: #f59e0b; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>Auth Setup</h1>
        <p>Log in to your application in the other tab. Complete any multi-factor authentication steps. When you're fully logged in, come back here and click the button below.</p>
        <div class="steps">
          <div class="step"><span class="num">1</span><span class="step-text">Switch to the other tab and log in to <strong>${block.startUrl}</strong></span></div>
          <div class="step"><span class="num">2</span><span class="step-text">Complete MFA/2FA if prompted (SMS, authenticator app, etc.)</span></div>
          <div class="step"><span class="num">3</span><span class="step-text">Verify you're fully logged in and can see the app dashboard</span></div>
          <div class="step"><span class="num">4</span><span class="step-text">Come back to this tab and click the button below</span></div>
        </div>
        <button id="saveBtn" onclick="saveAuth()">Save Auth & Close</button>
        <div class="status" id="status">Authentication saved successfully!</div>
        <p class="warning">This window will close automatically after saving.</p>
      </div>
      <script>
        function saveAuth() {
          const btn = document.getElementById('saveBtn');
          btn.disabled = true;
          btn.textContent = 'Saving...';
          window.__e2ePilotAuthDone = true;
        }
      </script>
    </body>
    </html>
  `);

  // Navigate the first tab to the target URL
  await page.goto(block.startUrl);

  // Bring the target page to front so user starts there
  await page.bringToFront();

  let authDone = false;

  // Poll the CONTROL PAGE (not the auth page) for the save signal
  // This never touches the auth flow pages — no interference with MFA
  const pollInterval = setInterval(async () => {
    if (authDone) return;
    try {
      const done = await controlPage.evaluate(() => {
        return (window as any).__e2ePilotAuthDone === true;
      }).catch(() => false);

      if (done) {
        authDone = true;
        clearInterval(pollInterval);
        activeSessions.delete(blockId);

        try {
          // Switch to the app tab to capture its auth state
          await page.bringToFront();
          // Small delay to ensure page is in focus
          await page.waitForTimeout(500);

          // Capture cookies from ALL pages in the context
          const cookies = await context.cookies();

          // Try to get localStorage from the main app page
          let localStorageItems: Array<{ name: string; value: string }> = [];
          try {
            // Navigate to the target origin if we're not already there
            const currentUrl = page.url();
            if (!currentUrl.startsWith(targetOrigin)) {
              await page.goto(block.startUrl, { waitUntil: "domcontentloaded", timeout: 10000 });
            }

            const ls = await page.evaluate(() => {
              const items: Record<string, string> = {};
              for (let i = 0; i < window.localStorage.length; i++) {
                const key = window.localStorage.key(i)!;
                items[key] = window.localStorage.getItem(key)!;
              }
              return items;
            });
            localStorageItems = Object.entries(ls).map(([name, value]) => ({ name, value }));
          } catch {
            // localStorage capture failed — cookies alone may suffice
          }

          const postLoginUrl = page.url();
          const storageState = {
            cookies,
            origins: [{
              origin: targetOrigin,
              localStorage: localStorageItems,
            }],
            postLoginUrl,
          };

          fs.writeFileSync(storagePath, JSON.stringify(storageState, null, 2));

          // Find the earliest cookie expiry to track auth expiration
          const now = Date.now() / 1000;
          const sessionCookieExpiries = cookies
            .filter((c: any) => c.expires && c.expires > now && c.expires < 253402300800) // exclude session cookies (expires=-1) and far-future
            .map((c: any) => c.expires);
          const earliestExpiry = sessionCookieExpiries.length > 0
            ? new Date(Math.min(...sessionCookieExpiries) * 1000)
            : null;

          await prisma.testBlock.update({
            where: { id: blockId },
            data: {
              authStoragePath: storagePath,
              authConfiguredAt: new Date(),
              authExpiresAt: earliestExpiry,
            },
          });

          // Show success on control page before closing
          try {
            await controlPage.evaluate(() => {
              const status = document.getElementById("status");
              const btn = document.getElementById("saveBtn") as HTMLButtonElement;
              if (status) status.classList.add("show");
              if (btn) btn.textContent = "Saved!";
            });
          } catch {}

          // Brief delay so user sees success, then close
          await page.waitForTimeout(1500);
        } catch (saveErr) {
          console.error("Failed to save auth state:", saveErr);
        }

        try { await context.close(); } catch {}
      }
    } catch {
      // Control page evaluate failed — skip this tick
    }
  }, 1000);

  context.on("close", () => {
    clearInterval(pollInterval);
    activeSessions.delete(blockId);
  });

  const sessionTimeout = setTimeout(() => {
    if (!authDone) {
      clearInterval(pollInterval);
      activeSessions.delete(blockId);
      context.close().catch(() => {});
    }
  }, 5 * 60 * 1000);

  activeSessions.set(blockId, { context, timeout: sessionTimeout });

  return NextResponse.json({
    message: "Browser launched. Log in, complete MFA if needed, then click 'Save Auth & Close' in the E2E Pilot tab.",
    blockId,
  });
}
