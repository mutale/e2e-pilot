# E2E Pilot UI Redesign

## Problem

The current UI is generic shadcn with no visual identity, confusing drill-down navigation (click through Block > Scope > Section > Test with no sidebar), clunky workflows requiring too many clicks, and tabbed test detail views that hide information behind tabs.

## Design Decisions

All decisions validated through visual mockups with the user:

1. **Visual style**: Vibrant but clean — violet (#7c3aed) / cyan (#0ea5e9) gradient accent on a deep dark or clean light base. Dense like a terminal app but not cluttered. No generic shadcn aesthetic.
2. **Layout**: Two-level sidebar with block dropdown + scope list. Sections and tests render in the main content area.
3. **Test detail**: Split pane — description + controls on the left, generated code on the right, run history tucked under description.
4. **Settings**: Modal dialog overlay, not a full page view.
5. **Theme**: Full dark and light mode support, not dark-only.

## Architecture

### Page Structure

```
┌─────────────────────────────────────────────────┐
│ Top Bar: Logo + Breadcrumbs + Theme Toggle + ⚙  │
├────────────┬────────────────────────────────────┤
│  Sidebar   │  Main Content Area                 │
│            │                                    │
│ [Block ▼]  │  (varies by selection)             │
│            │                                    │
│ Scopes:    │                                    │
│ > Auth     │                                    │
│   Cart     │                                    │
│   Search   │                                    │
│            │                                    │
│ ─────────  │                                    │
│ + Add Scope│                                    │
└────────────┴────────────────────────────────────┘
```

### Components

#### 1. Top Bar (`components/top-bar.tsx`)

- Left: Gradient logo icon + "E2E Pilot" text + breadcrumb trail
- Right: Theme toggle (sun/moon) + settings gear (opens modal)
- Height: 48px, border-bottom
- Breadcrumbs are clickable, showing the path to current selection

#### 2. Sidebar (`components/sidebar.tsx`)

- Width: 240px, border-right, full height below top bar
- **Block selector**: Dropdown at top showing current block name with its gradient icon. Click to switch blocks or create new one.
- **Scope list**: Below the dropdown. Each scope shows name + test count summary (pass/fail counts as small colored numbers). Active scope highlighted with left border accent (violet) and tinted background.
- **Add scope button**: At bottom of scope list
- **Settings shortcut**: Bottom of sidebar (but opens modal, not a page)
- Collapsible on mobile via hamburger in top bar

#### 3. Main Content Area — Dashboard View

Shown when no scope is selected (or on first load with no blocks).

- **Empty state**: Welcome message + "Create Your First Block" CTA with the gradient accent button
- **With blocks**: Grid of block cards showing name, URL, scope count, pass/fail/pending summary, progress bar, "Run All" button. Same as current but restyled with the new color system.

#### 4. Main Content Area — Scope Selected (`components/scope-content.tsx`)

When a scope is clicked in the sidebar, the main area shows its sections and tests. This is rendered by `ScopeContent`, which receives the scope ID and tree data.

**Props**: `{ scopeId: string; tree: TreeNode[]; onSelect: (id, type) => void; onRun: (...) => void; onAdd: (...) => void; onRefresh: () => void }`

- **Scope header**: Scope name + edit button (inline rename) + "Run All" button + delete
- **Scope settings**: Collapsible panel (collapsed by default, opened via "Configure" chevron button). Contains navigation steps textarea, extension path input, bridge toggle, save button.
- **Sections**: Each section is a labeled group with its tests listed below
  - Section header: name + test count + "Add Test" + "Upload Doc" buttons
  - Test rows: Status indicator (colored dot/icon) + test name + code status badge + click to open in split pane
- **Add section button**: Below the last section

#### 5. Main Content Area — Test Detail (Split Pane)

When a test is clicked, the main content becomes a split pane.

- **Left pane (~40% width)**:
  - Test name (editable inline)
  - Status badge (passed/failed/pending/running)
  - Description textarea (editable)
  - Action buttons: Run, Watch (headed), Generate/Regenerate Code, Save
  - Run history: Compact list below actions showing all runs as status pills with timestamps. Click to expand error details.

- **Right pane (~60% width)**:
  - "Generated Code" header + "Edit" toggle button
  - Code display with syntax highlighting (monospace, colored keywords)
  - When editing: textarea replaces the read-only view + Save button
  - Empty state: "No code generated yet" with prompt to write description and generate

- **Responsive**: On narrow screens, collapses to single column (description on top, code below)

#### 6. Settings Modal (`components/views/settings.tsx`)

- Triggered by gear icon in top bar
- Overlay dialog with backdrop blur
- Content:
  - AI Provider selector (Claude CLI / Anthropic API / OpenAI API)
  - API key inputs (shown conditionally)
  - Default extension path
  - Default headless checkbox
  - Save + Cancel buttons

#### 7. Block Settings (Modal)

- Accessed via "Edit Block" option in the block dropdown in the sidebar
- Rendered as a modal dialog (same pattern as settings modal)
- Fields: Name, Start URL, Auth required toggle, Authenticate button, Save + Cancel buttons

### Navigation State Model

The current app tracks a single `Selection` with `{id, type}`. The new layout needs to track two levels simultaneously so the sidebar stays visible while the main content changes.

```typescript
type AppState = {
  selectedBlockId: string | null;    // Which block is active in the dropdown
  selectedScopeId: string | null;    // Which scope is highlighted in the sidebar
  selectedTestId: string | null;     // Which test is open in split pane (or null for scope overview)
  modal: 'settings' | 'block-edit' | null;  // Which modal is open
};
```

**Navigation flows:**
- **App loads**: `selectedBlockId` = first block (or null if none). Main area shows dashboard.
- **Block selected in dropdown**: `selectedBlockId` changes, `selectedScopeId` and `selectedTestId` reset to null. Main area shows dashboard/block overview.
- **Scope clicked in sidebar**: `selectedScopeId` set, `selectedTestId` reset to null. Main area shows scope content (sections + tests).
- **Test clicked in scope content**: `selectedTestId` set. Main area shows split pane. Sidebar stays on the same scope.
- **Back from test**: `selectedTestId` reset to null. Returns to scope content view.

**Breadcrumbs** are derived from the state: Block name > Scope name > Test name (if applicable).

### Color System

#### Dark Mode

```
Background:          #09090b (zinc-950)
Surface/Card:        #111118 (custom dark with slight blue)
Surface elevated:    #18182f (custom dark violet tint)
Border:              #1a1a2e (subtle, blue-tinted)
Text primary:        #fafafa
Text secondary:      #a1a1aa (zinc-400)
Text muted:          #52525b (zinc-600)

Accent primary:      #7c3aed (violet-600)
Accent secondary:    #0ea5e9 (sky-500)
Accent gradient:     linear-gradient(135deg, #7c3aed, #0ea5e9)

Status passed bg:    #0d1a0d
Status passed border:#14532d
Status passed text:  #22c55e

Status failed bg:    #1a0d0d
Status failed border:#7f1d1d
Status failed text:  #ef4444

Status pending bg:   #111118
Status pending border:#27272a
Status pending text: #71717a

Status running:      #3b82f6 (blue-500) with pulse animation
```

#### Light Mode

```
Background:          #ffffff
Surface/Card:        #fafafa
Surface elevated:    #f0ebff (light violet tint)
Border:              #e4e4e7 (zinc-200)
Text primary:        #09090b
Text secondary:      #52525b (zinc-600)
Text muted:          #a1a1aa (zinc-400)

Accent primary:      #7c3aed (same violet)
Accent secondary:    #0ea5e9 (same sky)
Accent gradient:     same gradient

Status passed bg:    #f0fdf4
Status passed border:#bbf7d0
Status passed text:  #16a34a

Status failed bg:    #fef2f2
Status failed border:#fecaca
Status failed text:  #dc2626

Status pending bg:   #fafafa
Status pending border:#e4e4e7
Status pending text: #a1a1aa

Status running:      #3b82f6 with pulse animation
```

### Typography

- Font: System font stack (`-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`) — or Inter if loaded
- Code: `'SF Mono', 'Fira Code', 'JetBrains Mono', monospace`
- Sizes: Dense scale — 10px labels, 11px secondary, 12px body, 13px nav items, 14px headings, 16px page titles
- Weight: 400 body, 500 nav/labels, 600 headings, 800 logo

### Interactions

- **Sidebar scope hover**: Subtle background tint
- **Sidebar scope active**: Left border accent (violet) + tinted background
- **Test row hover**: Border color shifts toward accent
- **Buttons**: Solid accent for primary actions, subtle background for secondary
- **Status transitions**: Smooth color fade when test status changes
- **Running state**: Pulse animation on status indicator
- **Theme toggle**: Smooth transition on all color properties

### Files Changed

Components to modify:
- `app/globals.css` — Replace existing oklch color system with new hex-based CSS custom properties for both themes
- `app/layout.tsx` — Add theme provider, dark class management
- `app/page.tsx` — New layout structure with sidebar + main content, updated selection model (see Navigation State Model)
- `components/top-bar.tsx` — Redesign with gradient logo, breadcrumbs, theme toggle
- `components/views/dashboard.tsx` — Restyle block cards with new colors
- `components/views/block-detail.tsx` — Convert to modal dialog for block settings
- `components/views/test-detail.tsx` — Split pane layout
- `components/views/settings.tsx` — Convert to modal dialog

Components to create:
- `components/sidebar.tsx` — New file: sidebar with block dropdown and scope navigation
- `components/scope-content.tsx` — New file: main content view when a scope is selected (sections + tests inline)

Components to remove:
- `components/views/scope-detail.tsx` — Content merges into scope-content.tsx
- `components/views/section-detail.tsx` — Content merges into scope-content.tsx
- Old `components/tree-node.tsx` (already deleted per git status)

### What Stays the Same

- All API routes — no backend changes
- Prisma schema — no data model changes
- AI generation logic
- Test execution logic
- Document upload logic
- All `/lib` code
- shadcn UI primitives (button, dialog, input, etc.) — restyled via CSS variables
