/**
 * Headless Playwright crawler for Block Investigation.
 * Extracts structured page data from a URL with optional Layer 2 deep crawl.
 */

export interface PageData {
  url: string;
  title: string;
  metaDescription: string;
  headings: { level: number; text: string }[];
  navLinks: { text: string; href: string }[];
  forms: { action: string; method: string; inputs: { type: string; name: string; label: string }[] }[];
  interactiveElements: { tag: string; type?: string; text: string; label?: string }[];
  iframes: { src: string }[];
}

export interface CrawlResult {
  pages: PageData[];
  elapsedMs: number;
}

const MAX_CRAWL_MS = 20_000;
const LAYER1_TIMEOUT_MS = 5_000;
const MAX_LAYER2_PAGES = 5;
const MAX_CRAWL_DATA_BYTES = 500 * 1024; // 500KB

async function extractPageData(page: import("playwright").Page): Promise<PageData> {
  return await page.evaluate(() => {
    const headings: { level: number; text: string }[] = [];
    document.querySelectorAll("h1, h2, h3").forEach((el) => {
      const level = parseInt(el.tagName[1]);
      const text = (el.textContent || "").trim().slice(0, 200);
      if (text) headings.push({ level, text });
    });

    const navLinks: { text: string; href: string }[] = [];
    document.querySelectorAll("nav a, header a, [role='navigation'] a").forEach((el) => {
      const a = el as HTMLAnchorElement;
      const text = (a.textContent || "").trim().slice(0, 100);
      const href = a.getAttribute("href") || "";
      if (text && href) navLinks.push({ text, href });
    });

    const forms: PageData["forms"] = [];
    document.querySelectorAll("form").forEach((form) => {
      const inputs: { type: string; name: string; label: string }[] = [];
      form.querySelectorAll("input, select, textarea").forEach((inp) => {
        const el = inp as HTMLInputElement;
        const labelEl = el.id ? document.querySelector(`label[for="${el.id}"]`) : null;
        inputs.push({
          type: el.type || el.tagName.toLowerCase(),
          name: el.name || "",
          label: (labelEl?.textContent || el.placeholder || el.getAttribute("aria-label") || "").trim().slice(0, 100),
        });
      });
      forms.push({
        action: form.action || "",
        method: (form.method || "get").toUpperCase(),
        inputs,
      });
    });

    const interactiveElements: PageData["interactiveElements"] = [];
    document.querySelectorAll("button, a[href], input, select, textarea, [role='button'], [onclick]").forEach((el) => {
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || "").trim().slice(0, 100);
      const type = (el as HTMLInputElement).type || undefined;
      const label = el.getAttribute("aria-label") || undefined;
      if (text || label) {
        interactiveElements.push({ tag, type, text, label });
      }
    });
    // Cap interactive elements to 100
    interactiveElements.splice(100);

    const iframes: { src: string }[] = [];
    document.querySelectorAll("iframe").forEach((iframe) => {
      const src = iframe.src || iframe.getAttribute("src") || "";
      if (src) iframes.push({ src });
    });

    const metaDesc = document.querySelector('meta[name="description"]');

    return {
      url: window.location.href,
      title: document.title || "",
      metaDescription: metaDesc?.getAttribute("content") || "",
      headings,
      navLinks,
      forms,
      interactiveElements,
      iframes,
    };
  });
}

function needsLayer2(data: PageData): boolean {
  return (
    data.interactiveElements.length < 3 ||
    data.forms.length === 0 ||
    data.navLinks.length < 5
  );
}

function resolveInternalLinks(baseUrl: string, navLinks: { text: string; href: string }[]): string[] {
  const base = new URL(baseUrl);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const link of navLinks) {
    try {
      const resolved = new URL(link.href, baseUrl);
      if (resolved.hostname === base.hostname && !seen.has(resolved.pathname)) {
        seen.add(resolved.pathname);
        result.push(resolved.href);
      }
    } catch {
      // skip invalid URLs
    }
  }

  return result.slice(0, MAX_LAYER2_PAGES);
}

export async function crawlUrl(startUrl: string): Promise<CrawlResult> {
  const startTime = Date.now();

  // Dynamic import to avoid bundling playwright in the client
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      userAgent: "E2EPilot-Investigator/1.0",
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();

    // Layer 1: crawl the start URL
    await page.goto(startUrl, {
      waitUntil: "domcontentloaded",
      timeout: LAYER1_TIMEOUT_MS,
    });
    // Wait a bit for JS rendering
    await page.waitForTimeout(1000);

    const mainPageData = await extractPageData(page);
    const pages: PageData[] = [mainPageData];

    // Evaluate sufficiency
    if (needsLayer2(mainPageData)) {
      const internalLinks = resolveInternalLinks(startUrl, mainPageData.navLinks);

      for (const link of internalLinks) {
        if (Date.now() - startTime > MAX_CRAWL_MS - 2000) break; // leave 2s buffer

        try {
          await page.goto(link, {
            waitUntil: "domcontentloaded",
            timeout: 5000,
          });
          await page.waitForTimeout(500);
          const subData = await extractPageData(page);
          pages.push(subData);
        } catch {
          // skip pages that fail to load
        }
      }
    }

    await context.close();

    return { pages, elapsedMs: Date.now() - startTime };
  } finally {
    await browser.close();
  }
}

/**
 * Serialize crawl result to a string, trimming if over 500KB.
 */
export function serializeCrawlData(result: CrawlResult): string {
  let json = JSON.stringify(result, null, 0);

  if (Buffer.byteLength(json) > MAX_CRAWL_DATA_BYTES) {
    // Trim interactive elements progressively
    for (const page of result.pages) {
      page.interactiveElements = page.interactiveElements.slice(0, 20);
      page.headings = page.headings.slice(0, 20);
    }
    json = JSON.stringify(result, null, 0);
  }

  if (Buffer.byteLength(json) > MAX_CRAWL_DATA_BYTES) {
    // Drop all but first 2 pages
    result.pages = result.pages.slice(0, 2);
    json = JSON.stringify(result, null, 0);
  }

  return json;
}
