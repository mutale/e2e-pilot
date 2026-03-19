# Block Investigation & Smart Suggestions

## Overview

When a user creates a block (provides a URL), E2E Pilot automatically investigates the target application to understand its structure, features, and user flows. The investigation results are stored as a persistent App Profile on the block, which feeds all future AI operations (test generation, suggestions, debugging). Users can enrich the profile over time with additional context.

## Data Model: AppProfile

Every Block gets a one-to-one `AppProfile` that accumulates knowledge.

```prisma
model AppProfile {
  id                 String    @id @default(cuid())
  blockId            String    @unique
  block              TestBlock @relation(fields: [blockId], references: [id], onDelete: Cascade)
  description        String    @default("")       // AI-generated app summary
  appType            String    @default("")       // "e-commerce", "saas", "dashboard", etc.
  features           String    @default("")       // JSON array of discovered features
  flows              String    @default("")       // JSON array of discovered user flows
  sitemap            String    @default("")       // JSON of pages/routes discovered
  crawlData          String    @default("")       // JSON from the crawler
  userNotes          String    @default("")       // Free text context from the user
  docUrls            String    @default("")       // JSON array of documentation URLs
  status             String    @default("pending") // pending|investigating|ready|needs-more-data|failed
  errorMessage       String    @default("")       // Error details if investigation failed
  lastInvestigatedAt DateTime?
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt
}
```

Add `profile AppProfile?` relation to `TestBlock`.

**Key fields:**
- `features`: JSON array like `[{ "name": "User Authentication", "description": "Login, register, forgot password", "pages": ["/login", "/register"] }]`
- `flows`: JSON array like `[{ "name": "User Login", "steps": ["Navigate to /login", "Enter email", "Enter password", "Click submit", "Verify dashboard"], "pages": ["/login", "/dashboard"] }]`
- `status`: Drives UI behavior — `needs-more-data` triggers a nudge banner, `failed` shows error with retry option

**Data size constraints:**
- `crawlData`: Store only the structured extract (not raw HTML). Cap at 500KB — trim if larger.
- `features`, `flows`, `sitemap`: AI-generated summaries are the canonical source. These are typically small (<50KB).
- Accepted document formats for enrichment: txt, md, csv, pdf, doc, docx (same as existing upload).

## Block Creation Flow

The current simple CreateDialog (name only) becomes a two-phase experience.

### Phase 1: Basic Info (instant)

The CreateDialog expands to collect:
- **Block name** (required, same as now)
- **Start URL** (required — promoted from Block Edit to creation time)

Clicking "Create" immediately creates the block and transitions to Phase 2.

### Phase 2: Investigation Panel (5-20 seconds)

A panel shows live investigation progress with step-by-step indicators:

1. Scanning landing page... (checkmark when done)
2. Discovering navigation... (shows count of links found)
3. Analyzing forms & inputs...
4. Identifying user flows...
5. Generating app profile...

**Adaptive layering with a 20-second hard cap:**

- **Layer 1 (~5s)**: Crawl the start URL — DOM structure, headings, navigation links, forms, interactive elements, meta tags.
- **Layer 2 (if needed, +10-15s)**: Follow top navigation links, crawl 3-5 key internal pages to discover more structure and flows. Triggered when Layer 1 finds fewer than 3 interactive elements, no forms, or fewer than 5 navigation links.
- **Hard cap**: 20 seconds total, regardless of layer.

**Auth wall detection**: If the crawl lands on a login page or gets redirected to an auth URL, the investigation panel surfaces a warning: "This app requires authentication. Configure auth to investigate deeper." with a "Configure Auth" button that opens Block Edit's auth section.

**"Skip for now"** button lets the user bypass investigation. Block is created with profile status `needs-more-data`.

### Phase 3: Results & Smart Suggestions

After investigation completes, the panel transforms to show:

**Generated description** — editable text field with the AI-generated summary of the app.

**Discovered features** — checkbox list of detected features (e.g., "User Authentication", "Product Catalog"). Unchecked features are excluded from scaffolding.

**Suggested structure** — a tree of checkable items:
- Scope (one per major feature)
  - Section (grouping within the feature)
    - Test case (individual test with name and freeText)

**"Add more context" panel** — optional area to:
- Enter free text description
- Upload documents (PRDs, test plans — uses existing officeparser)
- Paste documentation URLs

**Actions:**
- **"Create Selected (N tests)"** — bulk-creates all checked scopes, sections, and test cases via the scaffold endpoint
- **"Skip & Start"** — saves the profile without scaffolding

## Enrichment & Continuous Learning

The App Profile grows through three channels:

### Manual enrichment (user-triggered)

On the Block Page, an "App Profile" section (collapsible card) shows:
- Generated description (editable)
- Source list: crawl data, user notes, uploaded docs
- "Add Context" button — free text, file upload, doc URLs
- "Re-investigate" button — re-crawls and merges findings
- "Refresh Suggestions" button — re-runs AI with enriched context

### Learning from tests (automatic)

When AI generates suggestions or code, existing test names/descriptions are included as context in the prompt. The AI naturally avoids suggesting duplicates and builds on what's already tested. No redundant storage needed.

### "Needs more data" nudge

When profile status is `needs-more-data`, a dismissible banner appears on the Block Page:
> "We could only detect limited information about this app. Add a description or upload documentation to get better test suggestions. [Add Context] [Dismiss]"

## Auth Badge UX Fix

Three locations get actionable auth configuration:

**Dashboard block cards**: Amber "Auth Required" badge gains a "Configure" link that opens Block Edit dialog focused on auth section.

**Block page header**: Auth indicator gets a "Configure Auth" button alongside the existing text.

**Sidebar**: ShieldAlert icon next to block name becomes clickable — opens Block Edit's auth section. Tooltip: "Auth not configured — click to set up".

All three open the same Block Edit dialog. No new auth flow needed.

## API Design

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `POST /api/blocks/[id]/investigate` | POST | Trigger investigation (crawl + AI analysis) |
| `GET /api/blocks/[id]/profile` | GET | Get the App Profile |
| `PUT /api/blocks/[id]/profile` | PUT | Update profile (description, userNotes, docUrls) |
| `POST /api/blocks/[id]/profile/enrich` | POST | Add source (file, doc URL, free text) and re-analyze |
| `POST /api/blocks/[id]/profile/suggest` | POST | Generate smart suggestions from current profile |
| `POST /api/blocks/[id]/scaffold` | POST | Bulk-create scopes/sections/tests from suggestions |

### Investigation endpoint flow

1. Verify block belongs to the caller's workspace (or single-user mode)
2. Create/update AppProfile with status `investigating`
3. Layer 1: Crawl start URL, extract DOM structure
4. Evaluate data sufficiency; if insufficient, Layer 2: follow links (up to 20s total)
5. Send crawl data to AI — get description, appType, features, flows
6. Save to profile, set status to `ready` or `needs-more-data`
7. Return full profile + suggestions (suggestions are ephemeral — returned inline, not stored)
8. On any failure: save partial crawl data (if any), set status to `failed` with `errorMessage`, return error. UI shows failure with "Retry" action.

**Concurrency**: Only one investigation per block at a time. If already `investigating`, return 409 Conflict.

The `/profile/suggest` endpoint re-generates suggestions from the stored profile (e.g., after enrichment via "Refresh Suggestions"). Same ephemeral response format.

### Scaffold endpoint

Requires workspace membership (editor+). Enforces limits: max 20 scopes, 50 sections, 200 tests per call.

Accepts a tree structure and bulk-creates in a single transaction:

```json
{
  "scopes": [
    {
      "name": "User Authentication",
      "sections": [
        {
          "name": "Login",
          "tests": [
            { "name": "User can log in with valid credentials", "freeText": "..." }
          ]
        }
      ]
    }
  ]
}
```

### Enrich endpoint

`PUT /api/blocks/[id]/profile` — simple field updates (description, userNotes, docUrls). No AI call.

`POST /api/blocks/[id]/profile/enrich` — accepts new context and triggers AI re-analysis:
- Request format: `multipart/form-data` for file uploads, or `application/json` for `{ type: "text"|"url", content: "..." }`
- Appends to existing profile sources, then re-runs AI analysis to update description/features/flows
- Updates profile status back to `ready` or `needs-more-data`

### Deprecation of existing suggest-tests endpoint

The existing `POST /api/suggest-tests` endpoint (single-page crawl + AI suggestions) is superseded by the investigation pipeline. It will be kept for backward compatibility but marked as deprecated. New code should use `/api/blocks/[id]/profile/suggest` instead.

### Blocks with existing scopes

When scaffolding on a block that already has scopes/sections, the scaffold endpoint creates new items alongside existing ones (no merge/dedup). The UI should warn: "This block already has N scopes. Scaffolding will add new ones." to prevent accidental duplication.

### Profile context in AI operations

All AI operations (code generation, failure analysis, debugging chat, suggestions) include the App Profile description and features in their system prompts when available. This gives the AI persistent understanding of the target application.

### Frontend note: startUrl promotion

The existing `POST /api/blocks` endpoint already accepts `startUrl` in the body. The change is purely frontend — the CreateDialog must collect both name and URL. The Block Edit dialog's URL field remains for editing after creation.
