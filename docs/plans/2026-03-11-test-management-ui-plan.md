# Test Management UI Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Next.js web application for managing and running AI-powered E2E tests against iframe-hosted workspace applications, with a tree-based UI, real-time test execution, and multi-provider AI test generation.

**Architecture:** Next.js 15 App Router with Prisma/SQLite for data, shadcn/ui for components, SSE for real-time updates, and a Playwright runner backend. The app wraps the existing iframe-bridge-extension infrastructure.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, Prisma, SQLite, Playwright, SSE

---

### Task 1: Scaffold Next.js Project

**Files:**
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/globals.css`
- Create: `tailwind.config.ts`
- Create: `next.config.ts`

**Step 1: Initialize Next.js inside the existing project**

Run from `/Users/yoda2/projects/saasmbs-e2e`:

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm --yes
```

Note: This will scaffold into the existing directory. If it warns about existing files, let it overwrite — we'll adjust after. The existing `tests/`, `fixtures/`, `helpers/`, `auth/` directories should remain untouched.

**Step 2: Install shadcn/ui**

```bash
npx shadcn@latest init -d
```

Select defaults (New York style, Zinc color, CSS variables).

**Step 3: Install core shadcn components**

```bash
npx shadcn@latest add button input label select textarea card badge separator scroll-area dialog dropdown-menu tabs tooltip sheet
```

**Step 4: Verify it runs**

```bash
npm run dev
```

Open http://localhost:3000, verify the default page loads.

**Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js 15 with Tailwind and shadcn/ui"
```

---

### Task 2: Set Up Prisma + SQLite Schema

**Files:**
- Create: `prisma/schema.prisma`
- Create: `lib/db.ts`

**Step 1: Install Prisma**

```bash
npm install prisma @prisma/client
npx prisma init --datasource-provider sqlite
```

**Step 2: Define the schema**

Replace `prisma/schema.prisma` with:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

model Settings {
  id                   Int      @id @default(1)
  aiProvider           String   @default("claude-cli") // "openai" | "anthropic" | "claude-cli"
  openaiApiKey         String   @default("")
  anthropicApiKey      String   @default("")
  defaultExtensionPath String   @default("../iframe-bridge-extension")
  defaultHeadless      Boolean  @default(true)
  updatedAt            DateTime @updatedAt
}

model TestBlock {
  id              String      @id @default(cuid())
  name            String
  startUrl        String
  authRequired    Boolean     @default(false)
  authStoragePath String      @default("")
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  scopes          TestScope[]
}

model TestScope {
  id              String        @id @default(cuid())
  blockId         String
  block           TestBlock     @relation(fields: [blockId], references: [id], onDelete: Cascade)
  name            String
  navigationSteps String        @default("")
  extensionPath   String        @default("")
  useBridge       Boolean       @default(true)
  order           Int           @default(0)
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  sections        TestSection[]
}

model TestSection {
  id          String     @id @default(cuid())
  scopeId     String
  scope       TestScope  @relation(fields: [scopeId], references: [id], onDelete: Cascade)
  name        String
  description String     @default("")
  order       Int        @default(0)
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
  testCases   TestCase[]
}

model TestCase {
  id            String    @id @default(cuid())
  sectionId     String
  section       TestSection @relation(fields: [sectionId], references: [id], onDelete: Cascade)
  name          String
  freeText      String    @default("")
  generatedCode String    @default("")
  codeStatus    String    @default("not_generated") // "not_generated" | "generating" | "ready" | "error"
  order         Int       @default(0)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  runs          TestRun[]
}

model TestRun {
  id            String    @id @default(cuid())
  testCaseId    String
  testCase      TestCase  @relation(fields: [testCaseId], references: [id], onDelete: Cascade)
  status        String    @default("running") // "running" | "passed" | "failed" | "error"
  errorMessage  String    @default("")
  log           String    @default("")
  artifactsPath String    @default("")
  startedAt     DateTime  @default(now())
  finishedAt    DateTime?
}
```

**Step 3: Create the Prisma client singleton**

Create `lib/db.ts`:

```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

**Step 4: Generate client and push schema**

```bash
npx prisma generate
npx prisma db push
```

**Step 5: Add `prisma/dev.db` to `.gitignore`**

Append to `.gitignore`:
```
prisma/dev.db
prisma/dev.db-journal
```

**Step 6: Seed default settings**

Create `prisma/seed.ts`:

```ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
  console.log("Seeded default settings");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

Add to `package.json`:
```json
"prisma": { "seed": "npx tsx prisma/seed.ts" }
```

Run: `npx prisma db seed`

**Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/seed.ts lib/db.ts .gitignore package.json
git commit -m "feat: add Prisma schema with SQLite for test hierarchy and settings"
```

---

### Task 3: API Routes — Settings CRUD

**Files:**
- Create: `app/api/settings/route.ts`

**Step 1: Create the settings API**

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  let settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) {
    settings = await prisma.settings.create({ data: { id: 1 } });
  }
  // Never send API keys in full — mask them
  return NextResponse.json({
    ...settings,
    openaiApiKey: settings.openaiApiKey ? "••••" + settings.openaiApiKey.slice(-4) : "",
    anthropicApiKey: settings.anthropicApiKey ? "••••" + settings.anthropicApiKey.slice(-4) : "",
  });
}

export async function PUT(request: Request) {
  const body = await request.json();
  // Only update fields that are present in the body
  const data: Record<string, unknown> = {};
  if (body.aiProvider !== undefined) data.aiProvider = body.aiProvider;
  if (body.openaiApiKey !== undefined && !body.openaiApiKey.startsWith("••••")) {
    data.openaiApiKey = body.openaiApiKey;
  }
  if (body.anthropicApiKey !== undefined && !body.anthropicApiKey.startsWith("••••")) {
    data.anthropicApiKey = body.anthropicApiKey;
  }
  if (body.defaultExtensionPath !== undefined) data.defaultExtensionPath = body.defaultExtensionPath;
  if (body.defaultHeadless !== undefined) data.defaultHeadless = body.defaultHeadless;

  const settings = await prisma.settings.update({
    where: { id: 1 },
    data,
  });

  return NextResponse.json({
    ...settings,
    openaiApiKey: settings.openaiApiKey ? "••••" + settings.openaiApiKey.slice(-4) : "",
    anthropicApiKey: settings.anthropicApiKey ? "••••" + settings.anthropicApiKey.slice(-4) : "",
  });
}
```

**Step 2: Test manually**

```bash
curl http://localhost:3000/api/settings
```

Expected: JSON with default settings.

**Step 3: Commit**

```bash
git add app/api/settings/route.ts
git commit -m "feat: add settings API route (GET/PUT)"
```

---

### Task 4: API Routes — Test Hierarchy CRUD

**Files:**
- Create: `app/api/blocks/route.ts`
- Create: `app/api/blocks/[id]/route.ts`
- Create: `app/api/scopes/route.ts`
- Create: `app/api/scopes/[id]/route.ts`
- Create: `app/api/sections/route.ts`
- Create: `app/api/sections/[id]/route.ts`
- Create: `app/api/test-cases/route.ts`
- Create: `app/api/test-cases/[id]/route.ts`

**Step 1: Create blocks CRUD**

`app/api/blocks/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const blocks = await prisma.testBlock.findMany({
    include: {
      scopes: {
        include: {
          sections: {
            include: {
              testCases: {
                include: {
                  runs: {
                    orderBy: { startedAt: "desc" },
                    take: 1,
                  },
                },
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(blocks);
}

export async function POST(request: Request) {
  const body = await request.json();
  const block = await prisma.testBlock.create({
    data: {
      name: body.name || "New Block",
      startUrl: body.startUrl || "",
      authRequired: body.authRequired || false,
    },
  });
  return NextResponse.json(block, { status: 201 });
}
```

`app/api/blocks/[id]/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const block = await prisma.testBlock.findUnique({
    where: { id },
    include: {
      scopes: {
        include: {
          sections: {
            include: { testCases: { orderBy: { order: "asc" } } },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!block) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(block);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const block = await prisma.testBlock.update({ where: { id }, data: body });
  return NextResponse.json(block);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testBlock.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
```

**Step 2: Create scopes CRUD**

`app/api/scopes/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.testScope.aggregate({
    where: { blockId: body.blockId },
    _max: { order: true },
  });
  const scope = await prisma.testScope.create({
    data: {
      blockId: body.blockId,
      name: body.name || "New Scope",
      navigationSteps: body.navigationSteps || "",
      extensionPath: body.extensionPath || "",
      useBridge: body.useBridge ?? true,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(scope, { status: 201 });
}
```

`app/api/scopes/[id]/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const scope = await prisma.testScope.update({ where: { id }, data: body });
  return NextResponse.json(scope);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testScope.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
```

**Step 3: Create sections CRUD**

`app/api/sections/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.testSection.aggregate({
    where: { scopeId: body.scopeId },
    _max: { order: true },
  });
  const section = await prisma.testSection.create({
    data: {
      scopeId: body.scopeId,
      name: body.name || "New Section",
      description: body.description || "",
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(section, { status: 201 });
}
```

`app/api/sections/[id]/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const section = await prisma.testSection.update({ where: { id }, data: body });
  return NextResponse.json(section);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testSection.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
```

**Step 4: Create test-cases CRUD**

`app/api/test-cases/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.testCase.aggregate({
    where: { sectionId: body.sectionId },
    _max: { order: true },
  });
  const testCase = await prisma.testCase.create({
    data: {
      sectionId: body.sectionId,
      name: body.name || "New Test",
      freeText: body.freeText || "",
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(testCase, { status: 201 });
}
```

`app/api/test-cases/[id]/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const testCase = await prisma.testCase.findUnique({
    where: { id },
    include: {
      runs: { orderBy: { startedAt: "desc" }, take: 20 },
      section: { include: { scope: { include: { block: true } } } },
    },
  });
  if (!testCase) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(testCase);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const testCase = await prisma.testCase.update({ where: { id }, data: body });
  return NextResponse.json(testCase);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
```

**Step 5: Commit**

```bash
git add app/api/blocks app/api/scopes app/api/sections app/api/test-cases
git commit -m "feat: add CRUD API routes for test hierarchy (blocks, scopes, sections, test cases)"
```

---

### Task 5: AI Generation Service

**Files:**
- Create: `lib/ai/generate.ts`
- Create: `lib/ai/providers/openai.ts`
- Create: `lib/ai/providers/anthropic.ts`
- Create: `lib/ai/providers/claude-cli.ts`
- Create: `lib/ai/system-prompt.ts`
- Create: `app/api/generate/route.ts`

**Step 1: Install AI SDKs**

```bash
npm install openai @anthropic-ai/sdk
```

**Step 2: Create system prompt**

`lib/ai/system-prompt.ts`:

```ts
export function buildSystemPrompt(context: {
  startUrl: string;
  navigationSteps: string;
  useBridge: boolean;
  sectionDescription: string;
}) {
  return `You are a Playwright test code generator. Generate ONLY the test body code (no imports, no test wrapper).

The code will be inserted inside a Playwright test function with these variables available:
- \`page\` — Playwright Page object (already navigated to the app, auth loaded)
- \`expect\` — Playwright expect function
- \`bridgeCommand(page, action, params)\` — sends a command to an iframe via the bridge extension

## Context
- Start URL: ${context.startUrl}
- Navigation to reach the app: ${context.navigationSteps}
- Bridge enabled: ${context.useBridge}
- Section: ${context.sectionDescription}

## Bridge Commands Available (use via bridgeCommand)
Actions: click, dblclick, hover, focus, blur, type, clear, setValue, select, check, selectOption, keyboard, dragAndDrop, fileUpload, dispatchEvent, getText, getHTML, getValue, getAttribute, getProperty, getComputedStyle, getBoundingRect, getTitle, getUrl, querySelector, querySelectorAll, exists, isVisible, count, snapshot, setText, setAttribute, removeAttribute, addClass, removeClass, toggleClass, scroll, scrollIntoView, waitForSelector, waitForText, waitForNavigation, evaluate

### Bridge command format:
\`\`\`ts
// Click a button inside iframe
const result = await bridgeCommand(page, "click", { selector: "#myButton" });

// Read text from iframe
const result = await bridgeCommand(page, "getText", { selector: ".title" }) as { text: string };

// Type into an input inside iframe
const result = await bridgeCommand(page, "type", { selector: "#nameInput", text: "John" });

// Check element exists
const result = await bridgeCommand(page, "exists", { selector: ".order-row" }) as { exists: boolean };

// Execute JS in iframe
const result = await bridgeCommand(page, "evaluate", { expression: "document.querySelectorAll('.row').length" }) as { result: unknown };

// Wait for element
const result = await bridgeCommand(page, "waitForSelector", { selector: ".success-toast", timeout: 5000 });
\`\`\`

### For actions on the PARENT page (outside iframe), use \`page\` directly:
\`\`\`ts
await page.click("#parentButton");
await page.fill("#parentInput", "value");
const text = await page.textContent(".parentElement");
\`\`\`

## Rules
- Output ONLY executable TypeScript code — no markdown, no explanations, no \`\`\` fences
- Use \`bridgeCommand\` for any interaction inside the iframe
- Use \`page\` directly for parent page interactions
- Use \`expect\` for assertions
- Add brief inline comments for clarity
- Handle async properly (await all promises)
`;
}
```

**Step 3: Create OpenAI provider**

`lib/ai/providers/openai.ts`:

```ts
import OpenAI from "openai";

export async function generateWithOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.2,
  });
  return response.choices[0]?.message?.content?.trim() || "";
}
```

**Step 4: Create Anthropic provider**

`lib/ai/providers/anthropic.ts`:

```ts
import Anthropic from "@anthropic-ai/sdk";

export async function generateWithAnthropic(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });
  const block = response.content.find((b) => b.type === "text");
  return block?.type === "text" ? block.text.trim() : "";
}
```

**Step 5: Create Claude CLI provider**

`lib/ai/providers/claude-cli.ts`:

```ts
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export async function generateWithClaudeCli(systemPrompt: string, userPrompt: string): Promise<string> {
  const fullPrompt = `${systemPrompt}\n\n---\n\nUser request:\n${userPrompt}`;
  try {
    const { stdout } = await execFileAsync("claude", ["--print", "-p", fullPrompt], {
      timeout: 120_000,
      maxBuffer: 1024 * 1024,
    });
    return stdout.trim();
  } catch (err: unknown) {
    const error = err as Error & { stderr?: string };
    throw new Error(`Claude CLI failed: ${error.stderr || error.message}`);
  }
}
```

**Step 6: Create the generation orchestrator**

`lib/ai/generate.ts`:

```ts
import { prisma } from "@/lib/db";
import { buildSystemPrompt } from "./system-prompt";
import { generateWithOpenAI } from "./providers/openai";
import { generateWithAnthropic } from "./providers/anthropic";
import { generateWithClaudeCli } from "./providers/claude-cli";

export async function generateTestCode(testCaseId: string): Promise<string> {
  const testCase = await prisma.testCase.findUnique({
    where: { id: testCaseId },
    include: { section: { include: { scope: { include: { block: true } } } } },
  });
  if (!testCase) throw new Error("Test case not found");

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Settings not found");

  const { block } = testCase.section.scope;
  const scope = testCase.section.scope;

  const systemPrompt = buildSystemPrompt({
    startUrl: block.startUrl,
    navigationSteps: scope.navigationSteps,
    useBridge: scope.useBridge,
    sectionDescription: testCase.section.description,
  });

  const userPrompt = `Generate test code for: "${testCase.name}"\n\nDescription:\n${testCase.freeText}`;

  await prisma.testCase.update({
    where: { id: testCaseId },
    data: { codeStatus: "generating" },
  });

  try {
    let code: string;
    switch (settings.aiProvider) {
      case "openai":
        if (!settings.openaiApiKey) throw new Error("OpenAI API key not configured");
        code = await generateWithOpenAI(settings.openaiApiKey, systemPrompt, userPrompt);
        break;
      case "anthropic":
        if (!settings.anthropicApiKey) throw new Error("Anthropic API key not configured");
        code = await generateWithAnthropic(settings.anthropicApiKey, systemPrompt, userPrompt);
        break;
      case "claude-cli":
        code = await generateWithClaudeCli(systemPrompt, userPrompt);
        break;
      default:
        throw new Error(`Unknown AI provider: ${settings.aiProvider}`);
    }

    // Strip markdown fences if AI included them
    code = code.replace(/^```(?:typescript|ts)?\n/gm, "").replace(/\n```$/gm, "");

    await prisma.testCase.update({
      where: { id: testCaseId },
      data: { generatedCode: code, codeStatus: "ready" },
    });

    return code;
  } catch (err: unknown) {
    const error = err as Error;
    await prisma.testCase.update({
      where: { id: testCaseId },
      data: { codeStatus: "error" },
    });
    throw error;
  }
}
```

**Step 7: Create the API route**

`app/api/generate/route.ts`:

```ts
import { generateTestCode } from "@/lib/ai/generate";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { testCaseId } = await request.json();
  if (!testCaseId) {
    return NextResponse.json({ error: "testCaseId required" }, { status: 400 });
  }
  try {
    const code = await generateTestCode(testCaseId);
    return NextResponse.json({ code });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

**Step 8: Commit**

```bash
git add lib/ai app/api/generate
git commit -m "feat: add AI test generation with OpenAI, Anthropic, and Claude CLI providers"
```

---

### Task 6: Test Runner Service

**Files:**
- Create: `lib/runner/execute.ts`
- Create: `lib/runner/template.ts`
- Create: `app/api/runs/route.ts`
- Create: `app/api/runs/[id]/route.ts`
- Create: `app/api/runs/events/route.ts`

**Step 1: Create the test template builder**

`lib/runner/template.ts`:

```ts
export function buildTestFile(opts: {
  testName: string;
  startUrl: string;
  navigationSteps: string;
  useBridge: boolean;
  extensionPath: string;
  authStoragePath: string;
  testBody: string;
}): string {
  return `
import { test, expect } from "../../fixtures/extension";
import { enableBridge, waitForBridge, bridgeCommand, selectLocation, selectApp } from "../../helpers/bridge";

test("${opts.testName.replace(/"/g, '\\"')}", async ({ page, extensionId }) => {
  // Navigate to start URL
  await page.goto("${opts.startUrl}");
  await page.waitForLoadState("networkidle");

${opts.navigationSteps ? `  // Navigation steps (execute via page interactions)\n  // TODO: Navigation steps are described as: ${opts.navigationSteps.replace(/\n/g, "\n  // ")}` : ""}

${opts.useBridge ? `  // Wait for iframe and enable bridge
  await page.waitForSelector("iframe", { timeout: 15000 });
  await enableBridge(page, extensionId);
  await waitForBridge(page);
` : ""}
  // Test body
  ${opts.testBody.split("\n").join("\n  ")}
});
`;
}
```

**Step 2: Create the run execution engine**

`lib/runner/execute.ts`:

```ts
import { prisma } from "@/lib/db";
import { buildTestFile } from "./template";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

type RunEventCallback = (event: {
  type: "test-start" | "test-pass" | "test-fail" | "test-error" | "run-complete";
  testCaseId: string;
  runId: string;
  message?: string;
}) => void;

export async function executeRun(
  targetType: "test" | "section" | "scope" | "block",
  targetId: string,
  headed: boolean,
  onEvent: RunEventCallback,
): Promise<void> {
  // Collect all test cases under the target
  const testCases = await collectTestCases(targetType, targetId);
  const readyTests = testCases.filter((tc) => tc.codeStatus === "ready" && tc.generatedCode);

  if (readyTests.length === 0) {
    onEvent({ type: "run-complete", testCaseId: "", runId: "", message: "No tests ready to run" });
    return;
  }

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  const tmpDir = path.join(process.cwd(), "tests", ".tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  for (const tc of readyTests) {
    const section = tc.section;
    const scope = section.scope;
    const block = scope.block;

    // Create run record
    const run = await prisma.testRun.create({
      data: { testCaseId: tc.id, status: "running" },
    });

    onEvent({ type: "test-start", testCaseId: tc.id, runId: run.id });

    // Build temp test file
    const testFile = buildTestFile({
      testName: tc.name,
      startUrl: block.startUrl,
      navigationSteps: scope.navigationSteps,
      useBridge: scope.useBridge,
      extensionPath: scope.extensionPath || settings?.defaultExtensionPath || "",
      authStoragePath: block.authStoragePath,
      testBody: tc.generatedCode,
    });

    const tmpFilePath = path.join(tmpDir, `${run.id}.spec.ts`);
    fs.writeFileSync(tmpFilePath, testFile);

    // Run playwright
    try {
      const result = await runPlaywright(tmpFilePath, headed);
      const status = result.exitCode === 0 ? "passed" : "failed";

      await prisma.testRun.update({
        where: { id: run.id },
        data: {
          status,
          errorMessage: result.stderr,
          log: result.stdout,
          finishedAt: new Date(),
        },
      });

      onEvent({
        type: status === "passed" ? "test-pass" : "test-fail",
        testCaseId: tc.id,
        runId: run.id,
        message: status === "failed" ? result.stderr.slice(0, 500) : undefined,
      });
    } catch (err: unknown) {
      const error = err as Error;
      await prisma.testRun.update({
        where: { id: run.id },
        data: {
          status: "error",
          errorMessage: error.message,
          finishedAt: new Date(),
        },
      });

      onEvent({
        type: "test-error",
        testCaseId: tc.id,
        runId: run.id,
        message: error.message,
      });
    } finally {
      // Clean up temp file
      try { fs.unlinkSync(tmpFilePath); } catch {}
    }

    // Prune old runs (keep last 20)
    const oldRuns = await prisma.testRun.findMany({
      where: { testCaseId: tc.id },
      orderBy: { startedAt: "desc" },
      skip: 20,
    });
    if (oldRuns.length > 0) {
      await prisma.testRun.deleteMany({
        where: { id: { in: oldRuns.map((r) => r.id) } },
      });
    }
  }

  onEvent({ type: "run-complete", testCaseId: "", runId: "", message: "All tests completed" });
}

function runPlaywright(specPath: string, headed: boolean): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const args = ["playwright", "test", specPath, "--reporter=list"];
    if (headed) args.push("--headed");

    const proc = spawn("npx", args, {
      cwd: process.cwd(),
      env: { ...process.env },
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d) => { stdout += d.toString(); });
    proc.stderr.on("data", (d) => { stderr += d.toString(); });

    proc.on("close", (code) => {
      resolve({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}

async function collectTestCases(targetType: string, targetId: string) {
  switch (targetType) {
    case "test":
      const tc = await prisma.testCase.findUnique({
        where: { id: targetId },
        include: { section: { include: { scope: { include: { block: true } } } } },
      });
      return tc ? [tc] : [];

    case "section":
      return prisma.testCase.findMany({
        where: { sectionId: targetId },
        include: { section: { include: { scope: { include: { block: true } } } } },
        orderBy: { order: "asc" },
      });

    case "scope":
      return prisma.testCase.findMany({
        where: { section: { scopeId: targetId } },
        include: { section: { include: { scope: { include: { block: true } } } } },
        orderBy: { order: "asc" },
      });

    case "block":
      return prisma.testCase.findMany({
        where: { section: { scope: { blockId: targetId } } },
        include: { section: { include: { scope: { include: { block: true } } } } },
        orderBy: { order: "asc" },
      });

    default:
      return [];
  }
}
```

**Step 3: Create SSE events route**

`app/api/runs/events/route.ts`:

```ts
import { NextRequest } from "next/server";

// Global event emitter for SSE — simple in-memory pub/sub
type Listener = (data: string) => void;
const listeners = new Set<Listener>();

export function emitRunEvent(event: Record<string, unknown>) {
  const data = JSON.stringify(event);
  listeners.forEach((fn) => fn(data));
}

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const listener: Listener = (data: string) => {
        controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      };
      listeners.add(listener);

      // Send keepalive every 30s
      const keepalive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          clearInterval(keepalive);
        }
      }, 30_000);

      // Cleanup on abort
      req.signal.addEventListener("abort", () => {
        listeners.delete(listener);
        clearInterval(keepalive);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
```

**Step 4: Create runs API route**

`app/api/runs/route.ts`:

```ts
import { executeRun } from "@/lib/runner/execute";
import { emitRunEvent } from "@/app/api/runs/events/route";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { targetType, targetId, headed } = await request.json();

  if (!targetType || !targetId) {
    return NextResponse.json({ error: "targetType and targetId required" }, { status: 400 });
  }

  // Execute asynchronously — don't await
  executeRun(targetType, targetId, headed ?? false, (event) => {
    emitRunEvent(event);
  }).catch((err) => {
    emitRunEvent({ type: "run-complete", error: err.message });
  });

  return NextResponse.json({ started: true });
}
```

`app/api/runs/[id]/route.ts`:

```ts
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = await prisma.testRun.findUnique({ where: { id } });
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(run);
}
```

**Step 5: Commit**

```bash
git add lib/runner app/api/runs
git commit -m "feat: add test runner with Playwright execution, SSE events, and run management"
```

---

### Task 7: App Shell — Sidebar + Layout

**Files:**
- Modify: `app/layout.tsx`
- Create: `app/globals.css` (update)
- Create: `components/sidebar.tsx`
- Create: `components/tree-node.tsx`
- Create: `lib/hooks/use-tree-data.ts`

**Step 1: Create the tree data hook**

`lib/hooks/use-tree-data.ts`:

```ts
"use client";

import { useState, useEffect, useCallback } from "react";

export type TreeNode = {
  id: string;
  type: "block" | "scope" | "section" | "test";
  name: string;
  status?: "passed" | "failed" | "running" | "error" | "not_generated" | "ready" | "idle";
  children?: TreeNode[];
};

export function useTreeData() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTree = useCallback(async () => {
    try {
      const res = await fetch("/api/blocks");
      const blocks = await res.json();

      const treeData: TreeNode[] = blocks.map((block: any) => ({
        id: block.id,
        type: "block" as const,
        name: block.name,
        status: getBlockStatus(block),
        children: block.scopes?.map((scope: any) => ({
          id: scope.id,
          type: "scope" as const,
          name: scope.name,
          status: getScopeStatus(scope),
          children: scope.sections?.map((section: any) => ({
            id: section.id,
            type: "section" as const,
            name: section.name,
            status: getSectionStatus(section),
            children: section.testCases?.map((tc: any) => ({
              id: tc.id,
              type: "test" as const,
              name: tc.name,
              status: getTestStatus(tc),
            })) || [],
          })) || [],
        })) || [],
      }));

      setTree(treeData);
    } catch (err) {
      console.error("Failed to fetch tree:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTree(); }, [fetchTree]);

  return { tree, loading, refresh: fetchTree };
}

function getTestStatus(tc: any): TreeNode["status"] {
  if (tc.codeStatus === "not_generated") return "not_generated";
  if (tc.codeStatus === "generating") return "running";
  if (tc.runs?.[0]?.status === "running") return "running";
  if (tc.runs?.[0]?.status === "passed") return "passed";
  if (tc.runs?.[0]?.status === "failed") return "failed";
  if (tc.runs?.[0]?.status === "error") return "error";
  return "ready";
}

function getSectionStatus(section: any): TreeNode["status"] {
  const statuses = section.testCases?.map((tc: any) => getTestStatus(tc)) || [];
  if (statuses.includes("running")) return "running";
  if (statuses.includes("failed") || statuses.includes("error")) return "failed";
  if (statuses.length > 0 && statuses.every((s: string) => s === "passed")) return "passed";
  return "idle";
}

function getScopeStatus(scope: any): TreeNode["status"] {
  const statuses = scope.sections?.map((s: any) => getSectionStatus(s)) || [];
  if (statuses.includes("running")) return "running";
  if (statuses.includes("failed")) return "failed";
  if (statuses.length > 0 && statuses.every((s: string) => s === "passed")) return "passed";
  return "idle";
}

function getBlockStatus(block: any): TreeNode["status"] {
  const statuses = block.scopes?.map((s: any) => getScopeStatus(s)) || [];
  if (statuses.includes("running")) return "running";
  if (statuses.includes("failed")) return "failed";
  if (statuses.length > 0 && statuses.every((s: string) => s === "passed")) return "passed";
  return "idle";
}
```

**Step 2: Create the tree node component**

`components/tree-node.tsx`:

```tsx
"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown, Globe, AppWindow, Folder, FlaskConical, Plus, Loader2, Check, X, Circle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TreeNode as TreeNodeType } from "@/lib/hooks/use-tree-data";

const icons = {
  block: Globe,
  scope: AppWindow,
  section: Folder,
  test: FlaskConical,
};

const statusColors: Record<string, string> = {
  passed: "text-emerald-400",
  failed: "text-red-400",
  running: "text-blue-400 animate-spin",
  error: "text-orange-400",
  not_generated: "text-zinc-500",
  ready: "text-zinc-400",
  idle: "text-zinc-500",
};

const StatusIcon = ({ status }: { status?: string }) => {
  switch (status) {
    case "passed": return <Check className="h-3 w-3 text-emerald-400" />;
    case "failed": return <X className="h-3 w-3 text-red-400" />;
    case "running": return <Loader2 className="h-3 w-3 text-blue-400 animate-spin" />;
    case "error": return <AlertCircle className="h-3 w-3 text-orange-400" />;
    default: return <Circle className="h-3 w-3 text-zinc-500" />;
  }
};

type Props = {
  node: TreeNodeType;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
  onAdd: (parentId: string, parentType: string) => void;
};

export function TreeNode({ node, depth, selectedId, onSelect, onAdd }: Props) {
  const [expanded, setExpanded] = useState(depth < 2);
  const Icon = icons[node.type];
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedId === node.id;

  const childType = node.type === "block" ? "scope" : node.type === "scope" ? "section" : "test";
  const canAddChildren = node.type !== "test";

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 px-2 py-1 cursor-pointer rounded-md text-sm hover:bg-zinc-800 group",
          isSelected && "bg-zinc-800 text-white"
        )}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => {
          onSelect(node.id, node.type);
          if (hasChildren || canAddChildren) setExpanded(!expanded);
        }}
      >
        {hasChildren || canAddChildren ? (
          expanded ? <ChevronDown className="h-3 w-3 shrink-0 text-zinc-500" /> : <ChevronRight className="h-3 w-3 shrink-0 text-zinc-500" />
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <StatusIcon status={node.status} />
        <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        <span className="truncate flex-1">{node.name}</span>
        {canAddChildren && (
          <button
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-zinc-700"
            onClick={(e) => {
              e.stopPropagation();
              onAdd(node.id, childType);
            }}
          >
            <Plus className="h-3 w-3 text-zinc-400" />
          </button>
        )}
      </div>

      {expanded && node.children?.map((child) => (
        <TreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedId={selectedId}
          onSelect={onSelect}
          onAdd={onAdd}
        />
      ))}
    </div>
  );
}
```

**Step 3: Create the sidebar**

`components/sidebar.tsx`:

```tsx
"use client";

import { Plus, Settings, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TreeNode } from "@/components/tree-node";
import type { TreeNode as TreeNodeType } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNodeType[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
  onAdd: (parentId: string, parentType: string) => void;
  onAddBlock: () => void;
  onOpenSettings: () => void;
};

export function Sidebar({ tree, loading, selectedId, onSelect, onAdd, onAddBlock, onOpenSettings }: Props) {
  return (
    <div className="w-72 border-r border-zinc-800 bg-zinc-950 flex flex-col h-screen">
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-blue-400" />
          <h1 className="font-semibold text-sm">Test Manager</h1>
        </div>
        <button onClick={onOpenSettings} className="p-1.5 rounded-md hover:bg-zinc-800">
          <Settings className="h-4 w-4 text-zinc-400" />
        </button>
      </div>

      {/* Tree */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {loading ? (
            <div className="text-zinc-500 text-sm p-4 text-center">Loading...</div>
          ) : tree.length === 0 ? (
            <div className="text-zinc-500 text-sm p-4 text-center">
              No test blocks yet. Create one to get started.
            </div>
          ) : (
            tree.map((node) => (
              <TreeNode
                key={node.id}
                node={node}
                depth={0}
                selectedId={selectedId}
                onSelect={onSelect}
                onAdd={onAdd}
              />
            ))
          )}
        </div>
      </ScrollArea>

      {/* Add Block Button */}
      <div className="p-3 border-t border-zinc-800">
        <Button variant="outline" size="sm" className="w-full" onClick={onAddBlock}>
          <Plus className="h-3.5 w-3.5 mr-2" /> New Block
        </Button>
      </div>
    </div>
  );
}
```

**Step 4: Update app layout**

`app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Test Manager",
  description: "AI-powered E2E test management",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-zinc-950 text-zinc-100 antialiased`}>
        {children}
      </body>
    </html>
  );
}
```

**Step 5: Commit**

```bash
git add app/layout.tsx components/sidebar.tsx components/tree-node.tsx lib/hooks/use-tree-data.ts
git commit -m "feat: add app shell with tree sidebar and layout"
```

---

### Task 8: Main Panel — Dashboard View

**Files:**
- Create: `components/views/dashboard.tsx`

**Step 1: Create dashboard**

`components/views/dashboard.tsx`:

```tsx
"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Globe, Check, X, Circle, AlertCircle } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNode[];
  onSelect: (id: string, type: string) => void;
  onRun: (targetType: string, targetId: string) => void;
};

function countTests(node: TreeNode): { total: number; passed: number; failed: number; notReady: number } {
  if (node.type === "test") {
    return {
      total: 1,
      passed: node.status === "passed" ? 1 : 0,
      failed: node.status === "failed" || node.status === "error" ? 1 : 0,
      notReady: node.status === "not_generated" ? 1 : 0,
    };
  }
  const counts = { total: 0, passed: 0, failed: 0, notReady: 0 };
  node.children?.forEach((child) => {
    const c = countTests(child);
    counts.total += c.total;
    counts.passed += c.passed;
    counts.failed += c.failed;
    counts.notReady += c.notReady;
  });
  return counts;
}

const StatusBadge = ({ status }: { status?: string }) => {
  switch (status) {
    case "passed": return <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">Passing</Badge>;
    case "failed": return <Badge className="bg-red-500/15 text-red-400 border-red-500/30">Failing</Badge>;
    case "running": return <Badge className="bg-blue-500/15 text-blue-400 border-blue-500/30">Running</Badge>;
    default: return <Badge className="bg-zinc-500/15 text-zinc-400 border-zinc-500/30">Idle</Badge>;
  }
};

export function Dashboard({ tree, onSelect, onRun }: Props) {
  if (tree.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Globe className="h-12 w-12 text-zinc-600 mx-auto" />
          <h2 className="text-lg font-medium text-zinc-300">Welcome to Test Manager</h2>
          <p className="text-sm text-zinc-500 max-w-md">
            Create a test block to get started. A block represents a target website
            with its authentication and test hierarchy.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 overflow-auto">
      <h2 className="text-lg font-semibold mb-4">Dashboard</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tree.map((block) => {
          const counts = countTests(block);
          return (
            <Card
              key={block.id}
              className="bg-zinc-900 border-zinc-800 p-4 cursor-pointer hover:border-zinc-700 transition-colors"
              onClick={() => onSelect(block.id, "block")}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-400" />
                  <h3 className="font-medium text-sm">{block.name}</h3>
                </div>
                <StatusBadge status={block.status} />
              </div>

              <div className="flex gap-4 text-xs text-zinc-500 mb-3">
                <span className="flex items-center gap-1"><Check className="h-3 w-3 text-emerald-400" />{counts.passed}</span>
                <span className="flex items-center gap-1"><X className="h-3 w-3 text-red-400" />{counts.failed}</span>
                <span className="flex items-center gap-1"><Circle className="h-3 w-3 text-zinc-500" />{counts.total - counts.passed - counts.failed}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500">{counts.total} tests ({block.children?.length || 0} scopes)</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRun("block", block.id);
                  }}
                >
                  <Play className="h-3 w-3 mr-1" /> Run All
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/views/dashboard.tsx
git commit -m "feat: add dashboard view with block summary cards"
```

---

### Task 9: Detail Views — Block, Scope, Section

**Files:**
- Create: `components/views/block-detail.tsx`
- Create: `components/views/scope-detail.tsx`
- Create: `components/views/section-detail.tsx`

**Step 1: Create block detail**

`components/views/block-detail.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Play, Save, Trash2, KeyRound } from "lucide-react";

type Props = {
  blockId: string;
  onRun: (targetType: string, targetId: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

export function BlockDetail({ blockId, onRun, onDelete, onRefresh }: Props) {
  const [block, setBlock] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/blocks/${blockId}`).then((r) => r.json()).then(setBlock);
  }, [blockId]);

  if (!block) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch(`/api/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: block.name,
        startUrl: block.startUrl,
        authRequired: block.authRequired,
        authStoragePath: block.authStoragePath,
      }),
    });
    setSaving(false);
    onRefresh();
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Block: {block.name}</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => onRun("block", blockId)}>
            <Play className="h-3.5 w-3.5 mr-1" /> Run All
          </Button>
          <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={onDelete}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-4">
        <div className="space-y-2">
          <Label>Name</Label>
          <Input value={block.name} onChange={(e) => setBlock({ ...block, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Start URL</Label>
          <Input value={block.startUrl} onChange={(e) => setBlock({ ...block, startUrl: e.target.value })} placeholder="https://demo.saasmbs.com" />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="authRequired"
            checked={block.authRequired}
            onChange={(e) => setBlock({ ...block, authRequired: e.target.checked })}
            className="rounded border-zinc-600"
          />
          <Label htmlFor="authRequired">Authentication required</Label>
        </div>
        {block.authRequired && (
          <div className="space-y-2">
            <Label>Auth Storage Path</Label>
            <div className="flex gap-2">
              <Input value={block.authStoragePath} onChange={(e) => setBlock({ ...block, authStoragePath: e.target.value })} placeholder="auth/storage-state.json" />
              <Button variant="outline" size="sm"><KeyRound className="h-3.5 w-3.5 mr-1" /> Setup Auth</Button>
            </div>
          </div>
        )}
        <Button onClick={save} disabled={saving}>
          <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving..." : "Save"}
        </Button>
      </Card>
    </div>
  );
}
```

**Step 2: Create scope detail**

`components/views/scope-detail.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Play, Save, Trash2 } from "lucide-react";

type Props = {
  scopeId: string;
  onRun: (targetType: string, targetId: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

export function ScopeDetail({ scopeId, onRun, onDelete, onRefresh }: Props) {
  const [scope, setScope] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/scopes/${scopeId}`).then((r) => r.json()).then(setScope);
  }, [scopeId]);

  if (!scope) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch(`/api/scopes/${scopeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: scope.name,
        navigationSteps: scope.navigationSteps,
        extensionPath: scope.extensionPath,
        useBridge: scope.useBridge,
      }),
    });
    setSaving(false);
    onRefresh();
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Scope: {scope.name}</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => onRun("scope", scopeId)}>
            <Play className="h-3.5 w-3.5 mr-1" /> Run All
          </Button>
          <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={onDelete}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-4">
        <div className="space-y-2">
          <Label>Name</Label>
          <Input value={scope.name} onChange={(e) => setScope({ ...scope, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Navigation Steps</Label>
          <Textarea
            value={scope.navigationSteps}
            onChange={(e) => setScope({ ...scope, navigationSteps: e.target.value })}
            placeholder="Select location 'Main Warehouse', open waffle menu, click 'Inventory'"
            rows={3}
          />
          <p className="text-xs text-zinc-500">Describe how to navigate from the start URL to this application.</p>
        </div>
        <div className="space-y-2">
          <Label>Extension Path</Label>
          <Input value={scope.extensionPath} onChange={(e) => setScope({ ...scope, extensionPath: e.target.value })} placeholder="../iframe-bridge-extension" />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="useBridge"
            checked={scope.useBridge}
            onChange={(e) => setScope({ ...scope, useBridge: e.target.checked })}
            className="rounded border-zinc-600"
          />
          <Label htmlFor="useBridge">Use iframe bridge</Label>
        </div>
        <Button onClick={save} disabled={saving}>
          <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving..." : "Save"}
        </Button>
      </Card>
    </div>
  );
}
```

**Step 3: Create section detail**

`components/views/section-detail.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Play, Save, Trash2, FlaskConical, Check, X, Circle } from "lucide-react";

type Props = {
  sectionId: string;
  onRun: (targetType: string, targetId: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
  onSelect: (id: string, type: string) => void;
};

export function SectionDetail({ sectionId, onRun, onDelete, onRefresh, onSelect }: Props) {
  const [section, setSection] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/sections/${sectionId}`).then((r) => r.json()).then(setSection);
  }, [sectionId]);

  if (!section) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch(`/api/sections/${sectionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: section.name, description: section.description }),
    });
    setSaving(false);
    onRefresh();
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case "passed": return <Check className="h-3 w-3 text-emerald-400" />;
      case "failed": case "error": return <X className="h-3 w-3 text-red-400" />;
      default: return <Circle className="h-3 w-3 text-zinc-500" />;
    }
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Section: {section.name}</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => onRun("section", sectionId)}>
            <Play className="h-3.5 w-3.5 mr-1" /> Run All
          </Button>
          <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={onDelete}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-4">
        <div className="space-y-2">
          <Label>Name</Label>
          <Input value={section.name} onChange={(e) => setSection({ ...section, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={section.description}
            onChange={(e) => setSection({ ...section, description: e.target.value })}
            placeholder="Describe what this section tests..."
            rows={2}
          />
        </div>
        <Button onClick={save} disabled={saving}>
          <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving..." : "Save"}
        </Button>
      </Card>

      {/* Test cases list */}
      <div>
        <h3 className="text-sm font-medium text-zinc-400 mb-2">Test Cases</h3>
        <div className="space-y-1">
          {section.testCases?.map((tc: any) => (
            <div
              key={tc.id}
              className="flex items-center gap-2 p-2 rounded-md hover:bg-zinc-900 cursor-pointer"
              onClick={() => onSelect(tc.id, "test")}
            >
              {statusIcon(tc.runs?.[0]?.status || tc.codeStatus)}
              <FlaskConical className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-sm flex-1">{tc.name}</span>
              <Badge variant="outline" className="text-xs">
                {tc.codeStatus === "ready" ? "Ready" : tc.codeStatus === "not_generated" ? "No code" : tc.codeStatus}
              </Badge>
            </div>
          ))}
          {(!section.testCases || section.testCases.length === 0) && (
            <p className="text-sm text-zinc-500 p-2">No test cases yet. Use the + button in the sidebar to add one.</p>
          )}
        </div>
      </div>
    </div>
  );
}
```

**Step 4: Add GET route for sections and scopes**

`app/api/scopes/[id]/route.ts` — add GET handler to the existing file:

Add before the PUT handler:
```ts
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scope = await prisma.testScope.findUnique({
    where: { id },
    include: { sections: { include: { testCases: true }, orderBy: { order: "asc" } } },
  });
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(scope);
}
```

`app/api/sections/[id]/route.ts` — add GET handler:

Add before the PUT handler:
```ts
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const section = await prisma.testSection.findUnique({
    where: { id },
    include: {
      testCases: {
        include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!section) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(section);
}
```

**Step 5: Commit**

```bash
git add components/views/block-detail.tsx components/views/scope-detail.tsx components/views/section-detail.tsx app/api/scopes app/api/sections
git commit -m "feat: add detail views for blocks, scopes, and sections"
```

---

### Task 10: Test Case Detail View (Split Editor + Code Preview)

**Files:**
- Create: `components/views/test-detail.tsx`

**Step 1: Create test detail view**

`components/views/test-detail.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Play, Eye, Save, Trash2, Sparkles, Loader2, Check, X, Clock, RotateCcw } from "lucide-react";

type Props = {
  testCaseId: string;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

export function TestDetail({ testCaseId, onRun, onDelete, onRefresh }: Props) {
  const [tc, setTc] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editableCode, setEditableCode] = useState("");
  const [editingCode, setEditingCode] = useState(false);

  useEffect(() => {
    fetch(`/api/test-cases/${testCaseId}`).then((r) => r.json()).then((data) => {
      setTc(data);
      setEditableCode(data.generatedCode || "");
      setEditingCode(false);
    });
  }, [testCaseId]);

  if (!tc) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    const body: any = { name: tc.name, freeText: tc.freeText };
    if (editingCode) {
      body.generatedCode = editableCode;
      body.codeStatus = editableCode.trim() ? "ready" : "not_generated";
    }
    await fetch(`/api/test-cases/${testCaseId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    setEditingCode(false);
    onRefresh();
  };

  const generate = async () => {
    setGenerating(true);
    try {
      // Save freeText first
      await fetch(`/api/test-cases/${testCaseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ freeText: tc.freeText }),
      });
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testCaseId }),
      });
      const data = await res.json();
      if (data.code) {
        setEditableCode(data.code);
        setTc({ ...tc, generatedCode: data.code, codeStatus: "ready" });
      } else if (data.error) {
        alert(`Generation failed: ${data.error}`);
      }
    } catch (err) {
      alert(`Generation failed: ${err}`);
    } finally {
      setGenerating(false);
      onRefresh();
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "passed": return <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30"><Check className="h-3 w-3 mr-1" />Passed</Badge>;
      case "failed": return <Badge className="bg-red-500/15 text-red-400 border-red-500/30"><X className="h-3 w-3 mr-1" />Failed</Badge>;
      case "running": return <Badge className="bg-blue-500/15 text-blue-400 border-blue-500/30"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Running</Badge>;
      case "error": return <Badge className="bg-orange-500/15 text-orange-400 border-orange-500/30">Error</Badge>;
      default: return <Badge className="bg-zinc-500/15 text-zinc-400 border-zinc-500/30">No runs</Badge>;
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Main content */}
      <div className="flex-1 p-6 overflow-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{tc.name}</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onRun("test", testCaseId)}>
              <Play className="h-3.5 w-3.5 mr-1" /> Run
            </Button>
            <Button size="sm" variant="outline" onClick={() => onRun("test", testCaseId, true)}>
              <Eye className="h-3.5 w-3.5 mr-1" /> Watch
            </Button>
            <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Free text editor */}
        <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-3">
          <div className="space-y-2">
            <Label>Test Name</Label>
            <Input value={tc.name} onChange={(e) => setTc({ ...tc, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Test Description (free text)</Label>
            <Textarea
              value={tc.freeText}
              onChange={(e) => setTc({ ...tc, freeText: e.target.value })}
              placeholder="Click the 'New Order' button, fill in customer name 'John', select product from dropdown, verify total is calculated..."
              rows={4}
              className="font-mono text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={save} disabled={saving} size="sm">
              <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving..." : "Save"}
            </Button>
            <Button onClick={generate} disabled={generating || !tc.freeText.trim()} size="sm" variant="secondary">
              {generating ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1" />}
              {tc.generatedCode ? "Regenerate" : "Generate"} Code
            </Button>
          </div>
        </Card>

        {/* Generated code preview */}
        <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <Label>Generated Playwright Code</Label>
            <div className="flex gap-2">
              <Badge variant="outline" className="text-xs">{tc.codeStatus}</Badge>
              {tc.generatedCode && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 text-xs"
                  onClick={() => setEditingCode(!editingCode)}
                >
                  {editingCode ? "Cancel Edit" : "Edit"}
                </Button>
              )}
            </div>
          </div>
          {editingCode ? (
            <Textarea
              value={editableCode}
              onChange={(e) => setEditableCode(e.target.value)}
              rows={15}
              className="font-mono text-xs bg-zinc-950"
            />
          ) : tc.generatedCode ? (
            <pre className="text-xs font-mono bg-zinc-950 rounded-md p-4 overflow-auto max-h-96 text-zinc-300 whitespace-pre-wrap">
              {tc.generatedCode}
            </pre>
          ) : (
            <div className="text-sm text-zinc-500 p-4 text-center">
              No code generated yet. Write a test description and click &quot;Generate Code&quot;.
            </div>
          )}
        </Card>
      </div>

      {/* Run history sidebar */}
      <div className="w-64 border-l border-zinc-800 p-4 overflow-auto">
        <h3 className="text-sm font-medium text-zinc-400 mb-3">Run History</h3>
        <div className="space-y-2">
          {tc.runs?.map((run: any) => (
            <div key={run.id} className="p-2 rounded-md bg-zinc-900 border border-zinc-800 space-y-1">
              <div className="flex items-center justify-between">
                {statusBadge(run.status)}
                <span className="text-xs text-zinc-500">
                  <Clock className="h-3 w-3 inline mr-0.5" />
                  {new Date(run.startedAt).toLocaleTimeString()}
                </span>
              </div>
              {run.errorMessage && (
                <p className="text-xs text-red-400 truncate">{run.errorMessage.slice(0, 100)}</p>
              )}
            </div>
          ))}
          {(!tc.runs || tc.runs.length === 0) && (
            <p className="text-xs text-zinc-500">No runs yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/views/test-detail.tsx
git commit -m "feat: add test case detail view with free text editor, code preview, and run history"
```

---

### Task 11: Settings Page

**Files:**
- Create: `components/views/settings.tsx`

**Step 1: Create settings view**

`components/views/settings.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Settings as SettingsIcon } from "lucide-react";

type Props = {
  onClose: () => void;
};

export function SettingsView({ onClose }: Props) {
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings);
  }, []);

  if (!settings) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SettingsIcon className="h-5 w-5 text-zinc-400" />
          <h2 className="text-lg font-semibold">Settings</h2>
        </div>
      </div>

      {/* AI Provider */}
      <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-4">
        <h3 className="font-medium text-sm">AI Provider</h3>
        <div className="space-y-2">
          <Label>Provider</Label>
          <Select value={settings.aiProvider} onValueChange={(v) => setSettings({ ...settings, aiProvider: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="claude-cli">Claude Code (local CLI — no API key)</SelectItem>
              <SelectItem value="anthropic">Anthropic API</SelectItem>
              <SelectItem value="openai">OpenAI API</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {settings.aiProvider === "openai" && (
          <div className="space-y-2">
            <Label>OpenAI API Key</Label>
            <Input
              type="password"
              value={settings.openaiApiKey}
              onChange={(e) => setSettings({ ...settings, openaiApiKey: e.target.value })}
              placeholder="sk-..."
            />
          </div>
        )}

        {settings.aiProvider === "anthropic" && (
          <div className="space-y-2">
            <Label>Anthropic API Key</Label>
            <Input
              type="password"
              value={settings.anthropicApiKey}
              onChange={(e) => setSettings({ ...settings, anthropicApiKey: e.target.value })}
              placeholder="sk-ant-..."
            />
          </div>
        )}

        {settings.aiProvider === "claude-cli" && (
          <p className="text-xs text-zinc-500">
            Uses the locally installed <code>claude</code> CLI. No API key needed.
            Make sure Claude Code is installed and available in your PATH.
          </p>
        )}
      </Card>

      {/* Defaults */}
      <Card className="bg-zinc-900 border-zinc-800 p-4 space-y-4">
        <h3 className="font-medium text-sm">Defaults</h3>
        <div className="space-y-2">
          <Label>Default Extension Path</Label>
          <Input
            value={settings.defaultExtensionPath}
            onChange={(e) => setSettings({ ...settings, defaultExtensionPath: e.target.value })}
            placeholder="../iframe-bridge-extension"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="defaultHeadless"
            checked={settings.defaultHeadless}
            onChange={(e) => setSettings({ ...settings, defaultHeadless: e.target.checked })}
            className="rounded border-zinc-600"
          />
          <Label htmlFor="defaultHeadless">Run tests headless by default</Label>
        </div>
      </Card>

      <Button onClick={save} disabled={saving}>
        <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving..." : saved ? "Saved!" : "Save Settings"}
      </Button>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/views/settings.tsx
git commit -m "feat: add settings view with AI provider and defaults configuration"
```

---

### Task 12: Wire Everything Together — Main Page

**Files:**
- Modify: `app/page.tsx`

**Step 1: Create the main page that connects sidebar + views**

`app/page.tsx`:

```tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/sidebar";
import { Dashboard } from "@/components/views/dashboard";
import { BlockDetail } from "@/components/views/block-detail";
import { ScopeDetail } from "@/components/views/scope-detail";
import { SectionDetail } from "@/components/views/section-detail";
import { TestDetail } from "@/components/views/test-detail";
import { SettingsView } from "@/components/views/settings";
import { useTreeData } from "@/lib/hooks/use-tree-data";

type Selection = {
  id: string;
  type: "block" | "scope" | "section" | "test" | "settings" | "dashboard";
};

export default function Home() {
  const { tree, loading, refresh } = useTreeData();
  const [selection, setSelection] = useState<Selection>({ id: "", type: "dashboard" });

  // SSE listener for real-time updates
  useEffect(() => {
    const eventSource = new EventSource("/api/runs/events");
    eventSource.onmessage = () => {
      refresh();
    };
    return () => eventSource.close();
  }, [refresh]);

  const handleSelect = useCallback((id: string, type: string) => {
    setSelection({ id, type: type as Selection["type"] });
  }, []);

  const handleAdd = useCallback(async (parentId: string, childType: string) => {
    const endpoints: Record<string, { url: string; body: Record<string, string> }> = {
      scope: { url: "/api/scopes", body: { blockId: parentId } },
      section: { url: "/api/sections", body: { scopeId: parentId } },
      test: { url: "/api/test-cases", body: { sectionId: parentId } },
    };
    const config = endpoints[childType];
    if (!config) return;

    const res = await fetch(config.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config.body),
    });
    const created = await res.json();
    await refresh();
    setSelection({ id: created.id, type: childType as Selection["type"] });
  }, [refresh]);

  const handleAddBlock = useCallback(async () => {
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "New Block", startUrl: "" }),
    });
    const created = await res.json();
    await refresh();
    setSelection({ id: created.id, type: "block" });
  }, [refresh]);

  const handleDelete = useCallback(async () => {
    const endpoints: Record<string, string> = {
      block: `/api/blocks/${selection.id}`,
      scope: `/api/scopes/${selection.id}`,
      section: `/api/sections/${selection.id}`,
      test: `/api/test-cases/${selection.id}`,
    };
    const url = endpoints[selection.type];
    if (!url) return;

    if (!confirm(`Delete this ${selection.type}? This cannot be undone.`)) return;

    await fetch(url, { method: "DELETE" });
    await refresh();
    setSelection({ id: "", type: "dashboard" });
  }, [selection, refresh]);

  const handleRun = useCallback(async (targetType: string, targetId: string, headed?: boolean) => {
    await fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, headed: headed ?? false }),
    });
    refresh();
  }, [refresh]);

  const renderMainPanel = () => {
    switch (selection.type) {
      case "settings":
        return <SettingsView onClose={() => setSelection({ id: "", type: "dashboard" })} />;
      case "block":
        return <BlockDetail blockId={selection.id} onRun={handleRun} onDelete={handleDelete} onRefresh={refresh} />;
      case "scope":
        return <ScopeDetail scopeId={selection.id} onRun={handleRun} onDelete={handleDelete} onRefresh={refresh} />;
      case "section":
        return <SectionDetail sectionId={selection.id} onRun={handleRun} onDelete={handleDelete} onRefresh={refresh} onSelect={handleSelect} />;
      case "test":
        return <TestDetail testCaseId={selection.id} onRun={handleRun} onDelete={handleDelete} onRefresh={refresh} />;
      default:
        return <Dashboard tree={tree} onSelect={handleSelect} onRun={handleRun} />;
    }
  };

  return (
    <div className="flex h-screen">
      <Sidebar
        tree={tree}
        loading={loading}
        selectedId={selection.id}
        onSelect={handleSelect}
        onAdd={handleAdd}
        onAddBlock={handleAddBlock}
        onOpenSettings={() => setSelection({ id: "", type: "settings" })}
      />
      {renderMainPanel()}
    </div>
  );
}
```

**Step 2: Verify the app runs**

```bash
npm run dev
```

Open http://localhost:3000, verify:
- Sidebar renders with "No test blocks" message
- "New Block" button works
- Settings page loads
- Can create block → scope → section → test
- Can edit test free text and generate code

**Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "feat: wire up main page with sidebar navigation and all detail views"
```

---

### Task 13: Polish and Test

**Step 1: Fix any TypeScript errors**

```bash
npx tsc --noEmit
```

Fix any errors found.

**Step 2: Verify full flow works**

1. Start dev server: `npm run dev`
2. Create a block with start URL `https://demo.saasmbs.com`
3. Create a scope under it
4. Create a section under the scope
5. Create a test case, write free text description
6. Configure AI provider in settings (Claude CLI or API key)
7. Click "Generate Code" — verify code appears
8. Click "Run" — verify test executes and status updates

**Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: polish TypeScript errors and UI issues"
```
