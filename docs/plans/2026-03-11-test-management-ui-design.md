# Test Management UI Design

## Overview

A Next.js web application for managing and running AI-powered E2E tests against iframe-hosted workspace applications. Users define tests in free text, AI generates Playwright code, and the app runs tests using the existing iframe-bridge-extension infrastructure.

## Architecture

```
Next.js App (localhost:3000)
├── UI: Tailwind + shadcn/ui, tree sidebar + main panel
├── API Routes: CRUD for test hierarchy, run execution, AI generation, settings
├── Database: SQLite via Prisma (test.db)
├── AI Layer: OpenAI API / Anthropic API / Claude CLI (shell spawn)
├── Runner: Playwright with iframe-bridge-extension (headless/headed)
└── Real-time: Server-Sent Events for run progress
```

## Data Model

```
TestBlock (target site + auth)
├── id, name, startUrl, authRequired, authStoragePath, createdAt, updatedAt
│
├── TestScope (app within workspace)
│   ├── id, blockId, name, navigationSteps, extensionPath, useBridge, order
│   │
│   ├── TestSection (feature area)
│   │   ├── id, scopeId, name, description, order
│   │   │
│   │   ├── TestCase
│   │   │   ├── id, sectionId, name, freeText, generatedCode
│   │   │   ├── codeStatus: "ready" | "generating" | "error" | "not_generated"
│   │   │   ├── order
│   │   │   │
│   │   │   └── TestRun (last 20 kept)
│   │   │       ├── id, testCaseId, startedAt, finishedAt
│   │   │       ├── status: "running" | "passed" | "failed" | "error"
│   │   │       ├── errorMessage, log
│   │   │       └── artifactsPath (screenshots, traces, videos)

Settings (singleton)
├── aiProvider: "openai" | "anthropic" | "claude-cli"
├── openaiApiKey, anthropicApiKey
├── defaultExtensionPath
├── defaultHeadless: boolean
```

## AI Test Generation

Context sent to AI:
- User's free-text test description
- Block start URL
- Scope navigation steps
- Bridge enabled/disabled
- Available bridge commands (44 actions with parameters)
- Section description for additional context
- Test fixture imports and helper API

AI providers:
- **OpenAI**: Direct API call with gpt-4o
- **Anthropic**: Direct API call with Claude Sonnet
- **Claude CLI**: Spawns `claude --print -p "prompt"` — no API key needed

User can review generated code, accept, edit, or regenerate.

## UI Layout

**Sidebar (always visible):**
- App logo + Settings gear icon at top
- Tree view with hierarchy: Block (globe) → Scope (app) → Section (folder) → Test (flask)
- Status dots per node (green/red/gray/spinner)
- "+" buttons at each level to create children

**Main panel views:**

| View | Content |
|------|---------|
| Dashboard | Summary cards per block: total tests, pass/fail, last run. "Run All" per block. |
| Block detail | Edit name/URL/auth. "Setup Auth" button. Child scopes. Run all in block. |
| Scope detail | Edit name/nav steps/bridge/extension path. Child sections. Run all in scope. |
| Section detail | Edit name/description. Child tests with inline status. Run all in section. |
| Test detail | Split: free-text editor (top) + generated code preview (bottom). Generate/Regenerate/Run/Watch buttons. Run history sidebar (last 20). |
| Settings | AI provider dropdown, API key inputs, default extension path, default headed/headless. |
| Run view | Real-time log (SSE), progress bar, per-test status. Artifact links. |

## Test Execution Flow

1. User clicks "Run" on any hierarchy level (test, section, scope, block)
2. Server collects all TestCases with generated code under that level
3. For each TestCase:
   - Create TestRun record (status: running)
   - Push SSE → UI shows spinner
   - Write temp .spec.ts combining fixture + beforeEach (nav + bridge) + test body
   - Spawn Playwright (`npx playwright test temp.spec.ts`)
   - Parse result, collect artifacts
   - Update TestRun (passed/failed/error)
   - Push SSE → UI updates
4. Prune runs > 20 per TestCase
5. Push SSE "run-complete"

Tests run sequentially within a run. Each gets a fresh browser context with auth state loaded. Headed mode (watch) available per-run toggle.

## Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Next.js 15 App Router | Full-stack in one | API routes + React UI, no separate backend |
| SQLite + Prisma | Local, zero-config | File-based DB, structured queries, migrations |
| shadcn/ui | Modern, customizable | Polished components, tree view, dark mode |
| SSE for real-time | Simple, reliable | No WebSocket complexity, one-directional updates |
| Temp spec files | Isolation | Each test runs in clean Playwright context |
| Settings in DB | Not .env | User-facing config managed through UI |
| Free-text per test | Simple input | Hierarchy provides structure, AI handles translation |
| Claude CLI via shell | No API key option | Spawns local `claude` process |
