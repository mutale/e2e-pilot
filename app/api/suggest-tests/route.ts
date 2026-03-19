import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { chromium } from "playwright";
import { generateWithOpenAI } from "@/lib/ai/providers/openai";
import { generateWithAnthropic } from "@/lib/ai/providers/anthropic";
import { generateWithClaudeCli } from "@/lib/ai/providers/claude-cli";
import { generateWithGemini } from "@/lib/ai/providers/gemini";
import { validateExternalUrl } from "@/lib/url-validator";

export async function POST(request: Request) {
  const { url, sectionId } = await request.json();
  if (!url) return NextResponse.json({ error: "URL required" }, { status: 400 });

  const urlCheck = await validateExternalUrl(url);
  if (!urlCheck.valid) return NextResponse.json({ error: urlCheck.error }, { status: 400 });

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) return NextResponse.json({ error: "Settings not found" }, { status: 500 });

  // Crawl the page
  let pageSnapshot = "";
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(2000);

    // Get page structure
    pageSnapshot = await page.evaluate(() => {
      const elements: string[] = [];

      // Collect interactive elements
      document.querySelectorAll("button, a, input, select, textarea, [role='button'], [onclick]").forEach(el => {
        const tag = el.tagName.toLowerCase();
        const text = (el as HTMLElement).innerText?.slice(0, 50) || "";
        const type = el.getAttribute("type") || "";
        const placeholder = el.getAttribute("placeholder") || "";
        const ariaLabel = el.getAttribute("aria-label") || "";
        const id = el.id || "";
        const name = el.getAttribute("name") || "";
        elements.push(`<${tag}${id ? ` id="${id}"` : ""}${type ? ` type="${type}"` : ""}${name ? ` name="${name}"` : ""}${ariaLabel ? ` aria-label="${ariaLabel}"` : ""}${placeholder ? ` placeholder="${placeholder}"` : ""}>${text}</${tag}>`);
      });

      // Collect forms
      const forms: string[] = [];
      document.querySelectorAll("form").forEach(form => {
        const action = form.getAttribute("action") || "";
        const method = form.getAttribute("method") || "";
        const inputs = Array.from(form.querySelectorAll("input, select, textarea")).map(inp => {
          return `  ${inp.tagName.toLowerCase()}[name="${inp.getAttribute("name")}"] type="${inp.getAttribute("type") || "text"}"`;
        }).join("\n");
        forms.push(`<form action="${action}" method="${method}">\n${inputs}\n</form>`);
      });

      // Get headings for structure
      const headings: string[] = [];
      document.querySelectorAll("h1, h2, h3").forEach(h => {
        headings.push(`${h.tagName}: ${(h as HTMLElement).innerText.slice(0, 80)}`);
      });

      // Get navigation
      const navLinks: string[] = [];
      document.querySelectorAll("nav a, [role='navigation'] a").forEach(a => {
        navLinks.push(`${(a as HTMLElement).innerText.slice(0, 40)} -> ${(a as HTMLAnchorElement).href}`);
      });

      return JSON.stringify({
        title: document.title,
        url: window.location.href,
        headings,
        navLinks: navLinks.slice(0, 20),
        forms,
        interactiveElements: elements.slice(0, 50),
      }, null, 2);
    });
  } catch (err: unknown) {
    console.error("Page crawl failed:", (err as Error).message);
    return NextResponse.json({ error: "Failed to analyze page. The URL may be unreachable." }, { status: 500 });
  } finally {
    await browser?.close();
  }

  // Send to AI for analysis
  const systemPrompt = `You are a QA engineer expert. Analyze the page structure and suggest end-to-end test cases.

Your response MUST be valid JSON with this structure:
{
  "suggestions": [
    {
      "name": "Short test name",
      "description": "What the test should verify",
      "freeText": "Detailed description for AI code generation",
      "priority": "high|medium|low",
      "category": "navigation|form|interaction|validation|accessibility|error-handling"
    }
  ]
}

Guidelines:
- Suggest 5-15 test cases covering the most important user flows
- Prioritize critical paths (login, checkout, form submission)
- Include both happy path and error cases
- Include edge cases (empty inputs, special characters)
- Include accessibility checks where relevant
- The freeText should be detailed enough for another AI to generate Playwright code from it`;

  const userPrompt = `Analyze this page and suggest test cases:\n\n${pageSnapshot}`;

  try {
    let response: string;
    switch (settings.aiProvider) {
      case "openai":
        response = await generateWithOpenAI(settings.openaiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "anthropic":
        response = await generateWithAnthropic(settings.anthropicApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "gemini":
        response = await generateWithGemini(settings.geminiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "claude-cli":
        response = await generateWithClaudeCli(systemPrompt, userPrompt);
        break;
      default:
        throw new Error(`Unknown provider: ${settings.aiProvider}`);
    }

    response = response.replace(/^```(?:json)?\n/gm, "").replace(/\n```$/gm, "");
    const result = JSON.parse(response);
    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("AI suggestion generation failed:", (err as Error).message);
    return NextResponse.json({ error: "Failed to generate suggestions. Please try again." }, { status: 500 });
  }
}
