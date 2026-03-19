import { NextResponse } from "next/server";
import { chromium } from "playwright";
import { validateExternalUrl } from "@/lib/url-validator";

export async function POST(request: Request) {
  const { url } = await request.json();
  if (!url) return NextResponse.json({ error: "URL required" }, { status: 400 });

  const urlCheck = await validateExternalUrl(url);
  if (!urlCheck.valid) return NextResponse.json({ error: urlCheck.error }, { status: 400 });

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(2000); // Let dynamic iframes load

    const frames = await page.evaluate(() => {
      const iframes = Array.from(document.querySelectorAll("iframe"));
      return iframes.map((iframe, index) => ({
        index,
        src: iframe.src || "(no src)",
        id: iframe.id || undefined,
        name: iframe.name || undefined,
        width: iframe.offsetWidth,
        height: iframe.offsetHeight,
        visible: iframe.offsetWidth > 0 && iframe.offsetHeight > 0,
      }));
    });

    return NextResponse.json({ frames });
  } catch (err: unknown) {
    console.error("Frame detection failed:", (err as Error).message);
    return NextResponse.json({ error: "Failed to detect frames. The page may be unreachable." }, { status: 500 });
  } finally {
    await browser?.close();
  }
}
