# E2E Pilot UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the entire frontend with a vibrant violet/cyan color system, two-level sidebar navigation, split-pane test detail, settings modal, and full dark/light theme support.

**Architecture:** Replace the current drill-down navigation with a persistent sidebar (block dropdown + scope list). Refactor the single-selection state model into a multi-level model tracking block, scope, and test independently. Convert settings and block config to modals. Restyle everything with a custom color system replacing the default shadcn theme.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, Lucide icons

---

## Chunk 1: Foundation — Theme System & Layout Shell

### Task 1: Theme Provider & Color System

**Files:**
- Create: `components/theme-provider.tsx`
- Modify: `app/globals.css`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Create the theme provider component**

Create `components/theme-provider.tsx` — a client component that manages dark/light mode via a React context, persists the choice to localStorage, and applies the `.dark` class to `<html>`.

```tsx
"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light";

const ThemeContext = createContext<{
  theme: Theme;
  toggle: () => void;
}>({ theme: "dark", toggle: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = localStorage.getItem("e2e-pilot-theme") as Theme | null;
    if (stored) setTheme(stored);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("e2e-pilot-theme", theme);
  }, [theme]);

  const toggle = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}
```

- [ ] **Step 2: Replace the color system in globals.css**

Replace the entire contents of `app/globals.css` with the new color system. This replaces the existing oklch-based colors with the hex-based vibrant theme from the spec.

```css
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@tailwind base;

@custom-variant dark (&:is(.dark *));
@tailwind components;
@tailwind utilities;

:root {
  --background: #ffffff;
  --foreground: #09090b;
  --card: #fafafa;
  --card-foreground: #09090b;
  --popover: #ffffff;
  --popover-foreground: #09090b;
  --primary: #7c3aed;
  --primary-foreground: #ffffff;
  --secondary: #f4f4f5;
  --secondary-foreground: #09090b;
  --muted: #f4f4f5;
  --muted-foreground: #71717a;
  --accent: #f0ebff;
  --accent-foreground: #09090b;
  --destructive: #ef4444;
  --border: #e4e4e7;
  --input: #e4e4e7;
  --ring: #7c3aed;
  --radius: 0.5rem;

  --surface: #fafafa;
  --surface-elevated: #f0ebff;
  --border-subtle: #e4e4e7;

  --status-passed-bg: #f0fdf4;
  --status-passed-border: #bbf7d0;
  --status-passed-text: #16a34a;
  --status-failed-bg: #fef2f2;
  --status-failed-border: #fecaca;
  --status-failed-text: #dc2626;
  --status-pending-bg: #fafafa;
  --status-pending-border: #e4e4e7;
  --status-pending-text: #a1a1aa;
  --status-running: #3b82f6;

  --gradient-accent: linear-gradient(135deg, #7c3aed, #0ea5e9);
}

.dark {
  --background: #09090b;
  --foreground: #fafafa;
  --card: #111118;
  --card-foreground: #fafafa;
  --popover: #111118;
  --popover-foreground: #fafafa;
  --primary: #7c3aed;
  --primary-foreground: #ffffff;
  --secondary: #18182f;
  --secondary-foreground: #fafafa;
  --muted: #18182f;
  --muted-foreground: #71717a;
  --accent: #18182f;
  --accent-foreground: #fafafa;
  --destructive: #ef4444;
  --border: #1a1a2e;
  --input: #111118;
  --ring: #7c3aed;

  --surface: #111118;
  --surface-elevated: #18182f;
  --border-subtle: #1a1a2e;

  --status-passed-bg: #0d1a0d;
  --status-passed-border: #14532d;
  --status-passed-text: #22c55e;
  --status-failed-bg: #1a0d0d;
  --status-failed-border: #7f1d1d;
  --status-failed-text: #ef4444;
  --status-pending-bg: #111118;
  --status-pending-border: #27272a;
  --status-pending-text: #71717a;
  --status-running: #3b82f6;

  --gradient-accent: linear-gradient(135deg, #7c3aed, #0ea5e9);
}

@theme inline {
  --font-sans: var(--font-sans);
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-border: var(--border);
  --color-destructive: var(--destructive);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent: var(--accent);
  --color-muted-foreground: var(--muted-foreground);
  --color-muted: var(--muted);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary: var(--secondary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary: var(--primary);
  --color-popover-foreground: var(--popover-foreground);
  --color-popover: var(--popover);
  --color-card-foreground: var(--card-foreground);
  --color-card: var(--card);
  --color-foreground: var(--foreground);
  --color-background: var(--background);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
    transition: background-color 0.2s, color 0.2s;
  }
  html {
    @apply font-sans;
  }
}
```

- [ ] **Step 3: Update layout.tsx to use ThemeProvider**

Modify `app/layout.tsx`: remove the hardcoded `"dark"` class from `<html>`, wrap `{children}` in `<ThemeProvider>`.

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "E2E Pilot",
  description: "AI-powered end-to-end testing",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 4: Verify the app builds and loads**

Run: `npm run build`
Expected: Build succeeds with no errors. The app should load in dark mode by default (localStorage empty = dark).

- [ ] **Step 5: Commit**

```bash
git add components/theme-provider.tsx app/globals.css app/layout.tsx
git commit -m "feat: add theme provider and new color system"
```

---

### Task 2: New Navigation State Model & Layout Shell

**Files:**
- Modify: `app/page.tsx`

- [ ] **Step 1: Replace the Selection type and state**

Replace the current `Selection` type and `useState` in `app/page.tsx` with the new multi-level state model. Keep all existing handler functions but adapt them to the new state.

Replace the `Selection` type and state at the top of `Home()`:

```tsx
type AppState = {
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  selectedTestId: string | null;
  modal: "settings" | "block-edit" | null;
};
```

```tsx
const [state, setState] = useState<AppState>({
  selectedBlockId: null,
  selectedScopeId: null,
  selectedTestId: null,
  modal: null,
});
```

- [ ] **Step 2: Update handler functions**

Replace `handleSelect` with specific handlers:

```tsx
const selectBlock = useCallback((blockId: string) => {
  setState((s) => ({ ...s, selectedBlockId: blockId, selectedScopeId: null, selectedTestId: null }));
}, []);

const selectScope = useCallback((scopeId: string) => {
  setState((s) => ({ ...s, selectedScopeId: scopeId, selectedTestId: null }));
}, []);

const selectTest = useCallback((testId: string) => {
  setState((s) => ({ ...s, selectedTestId: testId }));
}, []);

const goHome = useCallback(() => {
  setState({ selectedBlockId: null, selectedScopeId: null, selectedTestId: null, modal: null });
}, []);

const openModal = useCallback((modal: AppState["modal"]) => {
  setState((s) => ({ ...s, modal }));
}, []);

const closeModal = useCallback(() => {
  setState((s) => ({ ...s, modal: null }));
}, []);
```

Keep `handleAddBlock`, `handleAdd`, `handleDelete`, and `handleRun` but update them to use the new state shape. For `handleDelete`, set the appropriate ID to null after deletion. For `handleAdd`, update selection to navigate to the new item.

- [ ] **Step 3: Update the layout JSX**

Replace the current single-panel render with the sidebar + main content layout:

```tsx
return (
  <div className="flex flex-col h-screen">
    <TopBar
      breadcrumbs={breadcrumbs}
      onNavigate={(id, type) => {
        if (type === "block") selectBlock(id);
        else if (type === "scope") selectScope(id);
      }}
      onHome={goHome}
      onOpenSettings={() => openModal("settings")}
    />
    {loading ? (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          Loading...
        </div>
      </div>
    ) : (
      <div className="flex flex-1 overflow-hidden">
        {tree.length > 0 && (
          <Sidebar
            tree={tree}
            selectedBlockId={state.selectedBlockId}
            selectedScopeId={state.selectedScopeId}
            onSelectBlock={selectBlock}
            onSelectScope={selectScope}
            onAddBlock={handleAddBlock}
            onAddScope={(blockId) => handleAdd(blockId, "scope")}
            onEditBlock={() => openModal("block-edit")}
          />
        )}
        <main className="flex-1 overflow-y-auto">
          {renderMainPanel()}
        </main>
      </div>
    )}

    {/* Modals */}
    {state.modal === "settings" && (
      <SettingsView onClose={closeModal} />
    )}
    {state.modal === "block-edit" && state.selectedBlockId && (
      <BlockDetail blockId={state.selectedBlockId} onClose={closeModal} onRefresh={refresh} />
    )}
  </div>
);
```

- [ ] **Step 4: Update renderMainPanel**

```tsx
const renderMainPanel = () => {
  if (state.selectedTestId) {
    return (
      <TestDetail
        testCaseId={state.selectedTestId}
        onRun={handleRun}
        onDelete={() => {
          // delete then clear test selection
          const url = `/api/test-cases/${state.selectedTestId}`;
          if (!confirm("Delete this test? This cannot be undone.")) return;
          fetch(url, { method: "DELETE" }).then(() => {
            refresh();
            setState((s) => ({ ...s, selectedTestId: null }));
          });
        }}
        onRefresh={refresh}
      />
    );
  }
  if (state.selectedScopeId) {
    return (
      <ScopeContent
        scopeId={state.selectedScopeId}
        tree={tree}
        onSelectTest={selectTest}
        onRun={handleRun}
        onRefresh={refresh}
        onAdd={handleAdd}
      />
    );
  }
  return (
    <Dashboard
      tree={tree}
      onSelectBlock={selectBlock}
      onRun={handleRun}
      onAddBlock={handleAddBlock}
    />
  );
};
```

- [ ] **Step 5: Update breadcrumbs**

Update the `breadcrumbs` useMemo to derive from the new state shape:

```tsx
const breadcrumbs = useMemo((): Breadcrumb[] => {
  const crumbs: Breadcrumb[] = [];
  if (!state.selectedBlockId) return crumbs;

  const block = tree.find((b) => b.id === state.selectedBlockId);
  if (!block) return crumbs;
  crumbs.push({ label: block.name, id: block.id, type: "block" });

  if (!state.selectedScopeId) return crumbs;
  const scope = block.children?.find((s) => s.id === state.selectedScopeId);
  if (!scope) return crumbs;
  crumbs.push({ label: scope.name, id: scope.id, type: "scope" });

  if (!state.selectedTestId) return crumbs;
  for (const section of scope.children || []) {
    const test = section.children?.find((t) => t.id === state.selectedTestId);
    if (test) {
      crumbs.push({ label: test.name, id: test.id, type: "test" });
      break;
    }
  }
  return crumbs;
}, [state, tree]);
```

- [ ] **Step 6: Add stub imports for new components**

Add imports at top of `page.tsx` for components that don't exist yet (they will be created in subsequent tasks). For now, create minimal stubs:

Create `components/sidebar.tsx`:
```tsx
"use client";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNode[];
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  onSelectBlock: (id: string) => void;
  onSelectScope: (id: string) => void;
  onAddBlock: () => void;
  onAddScope: (blockId: string) => void;
  onEditBlock: () => void;
};

export function Sidebar(props: Props) {
  return <aside className="w-60 border-r border-border bg-card p-3">Sidebar stub</aside>;
}
```

Create `components/scope-content.tsx`:
```tsx
"use client";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  scopeId: string;
  tree: TreeNode[];
  onSelectTest: (id: string) => void;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onRefresh: () => void;
  onAdd: (parentId: string, childType: string) => void;
};

export function ScopeContent(props: Props) {
  return <div className="p-6">Scope content stub</div>;
}
```

Update imports in `page.tsx`:
```tsx
import { Sidebar } from "@/components/sidebar";
import { ScopeContent } from "@/components/scope-content";
```

Remove old imports that are no longer directly used in page.tsx:
```tsx
// Remove: import { ScopeDetail } from "@/components/views/scope-detail";
// Remove: import { SectionDetail } from "@/components/views/section-detail";
```

- [ ] **Step 7: Verify build**

Run: `npm run build`
Expected: Build succeeds. The app shows the new layout shell with sidebar stub + main content.

- [ ] **Step 8: Commit**

```bash
git add app/page.tsx components/sidebar.tsx components/scope-content.tsx
git commit -m "feat: new navigation state model and layout shell with sidebar/content split"
```

---

## Chunk 2: Sidebar & Top Bar

### Task 3: Top Bar Redesign

**Files:**
- Modify: `components/top-bar.tsx`

- [ ] **Step 1: Rewrite the top bar**

Replace the contents of `components/top-bar.tsx` with the redesigned version featuring gradient logo, breadcrumbs, theme toggle, and settings gear.

```tsx
"use client";

import { FlaskConical, Settings, ChevronRight, Home, Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/theme-provider";

export type Breadcrumb = {
  label: string;
  id: string;
  type: string;
};

type Props = {
  breadcrumbs: Breadcrumb[];
  onNavigate: (id: string, type: string) => void;
  onHome: () => void;
  onOpenSettings: () => void;
};

export function TopBar({ breadcrumbs, onNavigate, onHome, onOpenSettings }: Props) {
  const { theme, toggle } = useTheme();

  return (
    <header className="h-12 shrink-0 border-b border-border bg-card flex items-center justify-between px-4 z-10">
      {/* Left: logo + breadcrumbs */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <button
          onClick={onHome}
          className="flex items-center gap-2 shrink-0 hover:opacity-80 transition-opacity"
        >
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center"
            style={{ background: "var(--gradient-accent)" }}
          >
            <FlaskConical className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="font-semibold text-sm hidden sm:inline">E2E Pilot</span>
        </button>

        {breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 min-w-0 overflow-hidden ml-1">
            <button onClick={onHome} className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
              <Home className="h-3.5 w-3.5" />
            </button>
            {breadcrumbs.map((crumb, i) => (
              <div key={crumb.id} className="flex items-center gap-1 min-w-0">
                <ChevronRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                <button
                  onClick={() => onNavigate(crumb.id, crumb.type)}
                  className={`text-xs truncate max-w-[120px] sm:max-w-[180px] transition-colors ${
                    i === breadcrumbs.length - 1
                      ? "text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {crumb.label}
                </button>
              </div>
            ))}
          </nav>
        )}
      </div>

      {/* Right: theme toggle + settings */}
      <div className="flex items-center gap-1">
        <button
          onClick={toggle}
          className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <button
          onClick={onOpenSettings}
          className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. Top bar renders with gradient logo, theme toggle works.

- [ ] **Step 3: Commit**

```bash
git add components/top-bar.tsx
git commit -m "feat: redesign top bar with gradient logo and theme toggle"
```

---

### Task 4: Sidebar Component

**Files:**
- Modify: `components/sidebar.tsx`

- [ ] **Step 1: Implement the full sidebar**

Replace the stub in `components/sidebar.tsx` with the complete implementation featuring block dropdown and scope list.

```tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { Plus, ChevronDown, Check, Pencil, Globe } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNode[];
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  onSelectBlock: (id: string) => void;
  onSelectScope: (id: string) => void;
  onAddBlock: () => void;
  onAddScope: (blockId: string) => void;
  onEditBlock: () => void;
};

function countTests(node: TreeNode): { passed: number; failed: number; total: number } {
  if (node.type === "test") {
    return {
      total: 1,
      passed: node.status === "passed" ? 1 : 0,
      failed: node.status === "failed" || node.status === "error" ? 1 : 0,
    };
  }
  const counts = { total: 0, passed: 0, failed: 0 };
  node.children?.forEach((child) => {
    const c = countTests(child);
    counts.total += c.total;
    counts.passed += c.passed;
    counts.failed += c.failed;
  });
  return counts;
}

export function Sidebar({
  tree,
  selectedBlockId,
  selectedScopeId,
  onSelectBlock,
  onSelectScope,
  onAddBlock,
  onAddScope,
  onEditBlock,
}: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedBlock = tree.find((b) => b.id === selectedBlockId) || tree[0];
  const scopes = selectedBlock?.children || [];

  // Auto-select first block if none selected
  useEffect(() => {
    if (!selectedBlockId && tree.length > 0) {
      onSelectBlock(tree[0].id);
    }
  }, [selectedBlockId, tree, onSelectBlock]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <aside className="w-60 shrink-0 border-r border-border bg-card flex flex-col h-full overflow-hidden">
      {/* Block dropdown */}
      <div className="p-3 border-b border-border" ref={dropdownRef}>
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="w-full flex items-center gap-2 p-2 rounded-lg bg-secondary hover:bg-accent transition-colors"
        >
          <div
            className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-[10px] font-bold text-white"
            style={{ background: "var(--gradient-accent)" }}
          >
            {selectedBlock?.name?.charAt(0).toUpperCase() || "?"}
          </div>
          <span className="text-sm font-medium truncate flex-1 text-left">
            {selectedBlock?.name || "Select Block"}
          </span>
          <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
        </button>

        {dropdownOpen && (
          <div className="mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden z-50">
            {tree.map((block) => (
              <button
                key={block.id}
                onClick={() => {
                  onSelectBlock(block.id);
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
              >
                <Globe className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate flex-1">{block.name}</span>
                {block.id === selectedBlockId && (
                  <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                )}
              </button>
            ))}
            <div className="border-t border-border">
              <button
                onClick={() => {
                  onAddBlock();
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-muted-foreground"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Block</span>
              </button>
              {selectedBlock && (
                <button
                  onClick={() => {
                    onEditBlock();
                    setDropdownOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-muted-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Block</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scope list */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
          Scopes
        </div>
        <div className="space-y-1">
          {scopes.map((scope) => {
            const counts = countTests(scope);
            const isActive = scope.id === selectedScopeId;
            return (
              <button
                key={scope.id}
                onClick={() => onSelectScope(scope.id)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-sm transition-colors ${
                  isActive
                    ? "bg-secondary border-l-2 border-primary font-medium"
                    : "hover:bg-accent text-muted-foreground hover:text-foreground border-l-2 border-transparent"
                }`}
              >
                <span className="truncate flex-1">{scope.name}</span>
                <div className="flex gap-1 shrink-0">
                  {counts.passed > 0 && (
                    <span className="text-[10px]" style={{ color: "var(--status-passed-text)" }}>
                      {counts.passed}
                    </span>
                  )}
                  {counts.failed > 0 && (
                    <span className="text-[10px]" style={{ color: "var(--status-failed-text)" }}>
                      {counts.failed}
                    </span>
                  )}
                  {counts.total - counts.passed - counts.failed > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {counts.total - counts.passed - counts.failed}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Add scope */}
      {selectedBlock && (
        <div className="p-3 border-t border-border">
          <button
            onClick={() => onAddScope(selectedBlock.id)}
            className="w-full flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-md bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            <Plus className="h-3 w-3" />
            Add Scope
          </button>
        </div>
      )}
    </aside>
  );
}
```

- [ ] **Step 2: Verify build and test sidebar**

Run: `npm run build`
Expected: Build succeeds. Sidebar shows block dropdown, scope list, and add scope button.

- [ ] **Step 3: Commit**

```bash
git add components/sidebar.tsx
git commit -m "feat: implement sidebar with block dropdown and scope navigation"
```

---

## Chunk 3: Content Views

### Task 5: Dashboard Restyle

**Files:**
- Modify: `components/views/dashboard.tsx`

- [ ] **Step 1: Update Dashboard props and restyle**

Update the `Props` type to use the new callback signature and restyle cards with the new color system. The changes:
- Rename `onSelect` to `onSelectBlock` (takes just blockId)
- Use `var(--gradient-accent)` for the block icon
- Use `var(--status-*)` CSS variables for status colors
- Tighter spacing, smaller text per the spec

Replace the `Props` type:
```tsx
type Props = {
  tree: TreeNode[];
  onSelectBlock: (id: string) => void;
  onRun: (targetType: string, targetId: string) => void;
  onAddBlock: () => void;
};
```

Update the component signature and all references from `onSelect(block.id, "block")` to `onSelectBlock(block.id)`.

Restyle the block card's icon div to use the gradient:
```tsx
<div
  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
  style={{ background: "var(--gradient-accent)" }}
>
  <Globe className="h-4 w-4 text-white" />
</div>
```

Update the primary action button to use `bg-primary`:
```tsx
<button
  onClick={onAddBlock}
  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity shrink-0"
>
```

Update the status colors to use CSS variables:
```tsx
const colors: Record<string, string> = {
  passed: "var(--status-passed-text)",
  failed: "var(--status-failed-text)",
  running: "var(--status-running)",
  error: "var(--status-failed-text)",
};
// Use inline style={{ color: colors[status] }} instead of Tailwind classes
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. Dashboard cards use gradient icons and new color system.

- [ ] **Step 3: Commit**

```bash
git add components/views/dashboard.tsx
git commit -m "feat: restyle dashboard with vibrant color system"
```

---

### Task 6: Scope Content View

**Files:**
- Modify: `components/scope-content.tsx`

- [ ] **Step 1: Implement the full scope content view**

Replace the stub in `components/scope-content.tsx`. This component shows sections and tests for the selected scope, with a collapsible config panel.

```tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { Play, Save, Trash2, Plus, Upload, ChevronDown, Loader2, FlaskConical } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  scopeId: string;
  tree: TreeNode[];
  onSelectTest: (id: string) => void;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onRefresh: () => void;
  onAdd: (parentId: string, childType: string) => void;
};

function StatusDot({ status }: { status: string }) {
  const style: Record<string, { bg: string; animate?: boolean }> = {
    passed: { bg: "var(--status-passed-text)" },
    failed: { bg: "var(--status-failed-text)" },
    error: { bg: "var(--status-failed-text)" },
    running: { bg: "var(--status-running)", animate: true },
  };
  const s = style[status];
  return (
    <div
      className={`w-2 h-2 rounded-full shrink-0 ${s?.animate ? "animate-pulse" : ""}`}
      style={{ backgroundColor: s?.bg || "var(--status-pending-text)" }}
    />
  );
}

export function ScopeContent({ scopeId, tree, onSelectTest, onRun, onRefresh, onAdd }: Props) {
  const [scope, setScope] = useState<any>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingSectionId, setUploadingSectionId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetSection, setUploadTargetSection] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/scopes/${scopeId}`).then((r) => r.json()).then(setScope);
  }, [scopeId]);

  // Get scope node from tree for sections/tests
  const scopeNode = tree.flatMap((b) => b.children || []).find((s) => s.id === scopeId);
  const sections = scopeNode?.children || [];

  const saveScope = async () => {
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetSection) return;
    setUploadingSectionId(uploadTargetSection);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("sectionId", uploadTargetSection);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.error) alert(`Upload failed: ${data.error}`);
      else {
        alert(data.message);
        onRefresh();
      }
    } catch (err) {
      alert(`Upload failed: ${err}`);
    } finally {
      setUploadingSectionId(null);
      setUploadTargetSection(null);
      e.target.value = "";
    }
  };

  if (!scope) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold truncate">{scope.name}</h2>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => onRun("scope", scopeId)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
            >
              <Play className="h-3 w-3" /> Run All
            </button>
          </div>
        </div>

        {/* Collapsible config */}
        <div className="border border-border rounded-lg overflow-hidden">
          <button
            onClick={() => setConfigOpen(!configOpen)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
          >
            Configure
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${configOpen ? "rotate-180" : ""}`} />
          </button>
          {configOpen && (
            <div className="border-t border-border p-4 space-y-3 bg-card">
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Name</label>
                <input
                  value={scope.name}
                  onChange={(e) => setScope({ ...scope, name: e.target.value })}
                  className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Navigation Steps</label>
                <textarea
                  value={scope.navigationSteps}
                  onChange={(e) => setScope({ ...scope, navigationSteps: e.target.value })}
                  placeholder="How to navigate from start URL to this scope..."
                  rows={3}
                  className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Extension Path</label>
                <input
                  value={scope.extensionPath}
                  onChange={(e) => setScope({ ...scope, extensionPath: e.target.value })}
                  placeholder="../iframe-bridge-extension"
                  className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scope.useBridge}
                  onChange={(e) => setScope({ ...scope, useBridge: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm">Use iframe bridge</span>
              </label>
              <button
                onClick={saveScope}
                disabled={saving}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <Save className="h-3 w-3" /> {saving ? "Saving..." : "Save"}
              </button>
            </div>
          )}
        </div>

        {/* Sections & tests */}
        {sections.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-8 text-center">
            <FlaskConical className="h-8 w-8 mx-auto mb-3" style={{ color: "var(--status-pending-text)" }} />
            <p className="text-sm text-muted-foreground mb-3">No sections yet.</p>
            <button
              onClick={() => onAdd(scopeId, "section")}
              className="inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-md bg-secondary hover:bg-accent transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Create First Section
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {sections.map((section) => {
              const tests = section.children || [];
              return (
                <div key={section.id}>
                  {/* Section header */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {section.name}
                      <span className="ml-2 normal-case tracking-normal">{tests.length} tests</span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          setUploadTargetSection(section.id);
                          fileInputRef.current?.click();
                        }}
                        disabled={uploadingSectionId === section.id}
                        className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                      >
                        {uploadingSectionId === section.id ? (
                          <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        ) : (
                          <Upload className="h-2.5 w-2.5" />
                        )}
                        Upload
                      </button>
                      <button
                        onClick={() => onAdd(section.id, "test")}
                        className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Plus className="h-2.5 w-2.5" /> Test
                      </button>
                    </div>
                  </div>

                  {/* Test rows */}
                  <div className="space-y-1">
                    {tests.map((test) => {
                      const status = test.status || "idle";
                      return (
                        <button
                          key={test.id}
                          onClick={() => onSelectTest(test.id)}
                          className="w-full flex items-center gap-3 px-3 py-2 rounded-md border border-border hover:border-primary/30 bg-card transition-colors text-left"
                        >
                          <StatusDot status={status} />
                          <span className="text-sm flex-1 truncate">{test.name}</span>
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                test.status === "passed"
                                  ? "var(--status-passed-bg)"
                                  : test.status === "failed" || test.status === "error"
                                  ? "var(--status-failed-bg)"
                                  : "var(--status-pending-bg)",
                              color:
                                test.status === "passed"
                                  ? "var(--status-passed-text)"
                                  : test.status === "failed" || test.status === "error"
                                  ? "var(--status-failed-text)"
                                  : "var(--status-pending-text)",
                              border: `1px solid ${
                                test.status === "passed"
                                  ? "var(--status-passed-border)"
                                  : test.status === "failed" || test.status === "error"
                                  ? "var(--status-failed-border)"
                                  : "var(--status-pending-border)"
                              }`,
                            }}
                          >
                            {test.status === "passed"
                              ? "Passed"
                              : test.status === "failed" || test.status === "error"
                              ? "Failed"
                              : test.status === "running"
                              ? "Running"
                              : "Pending"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add section */}
        <button
          onClick={() => onAdd(scopeId, "section")}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus className="h-3 w-3" /> Add Section
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.docx,.xlsx,.xls,.pptx,.csv"
          className="hidden"
          onChange={handleFileUpload}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. Clicking a scope in the sidebar shows sections and test rows.

- [ ] **Step 3: Commit**

```bash
git add components/scope-content.tsx
git commit -m "feat: implement scope content view with sections and test list"
```

---

### Task 7: Test Detail Split Pane

**Files:**
- Modify: `components/views/test-detail.tsx`

- [ ] **Step 1: Rewrite test detail as split pane**

Replace the contents of `components/views/test-detail.tsx` with the split-pane layout: description + controls on the left, code on the right, run history below description.

```tsx
"use client";

import { useState, useEffect } from "react";
import {
  Play, Eye, Save, Trash2, Sparkles, Loader2, Check, X, Clock, Code2,
} from "lucide-react";

type Props = {
  testCaseId: string;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; border: string; text: string }> = {
    passed: {
      bg: "var(--status-passed-bg)",
      border: "var(--status-passed-border)",
      text: "var(--status-passed-text)",
    },
    failed: {
      bg: "var(--status-failed-bg)",
      border: "var(--status-failed-border)",
      text: "var(--status-failed-text)",
    },
    running: {
      bg: "var(--status-pending-bg)",
      border: "var(--status-pending-border)",
      text: "var(--status-running)",
    },
    error: {
      bg: "var(--status-failed-bg)",
      border: "var(--status-failed-border)",
      text: "var(--status-failed-text)",
    },
  };
  const s = map[status] || {
    bg: "var(--status-pending-bg)",
    border: "var(--status-pending-border)",
    text: "var(--status-pending-text)",
  };
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full"
      style={{ backgroundColor: s.bg, border: `1px solid ${s.border}`, color: s.text }}
    >
      {status === "passed" && <Check className="h-2.5 w-2.5" />}
      {status === "failed" && <X className="h-2.5 w-2.5" />}
      {status === "running" && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

export function TestDetail({ testCaseId, onRun, onDelete, onRefresh }: Props) {
  const [tc, setTc] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editableCode, setEditableCode] = useState("");
  const [editingCode, setEditingCode] = useState(false);

  useEffect(() => {
    fetch(`/api/test-cases/${testCaseId}`)
      .then((r) => r.json())
      .then((data) => {
        setTc(data);
        setEditableCode(data.generatedCode || "");
        setEditingCode(false);
      });
  }, [testCaseId]);

  if (!tc) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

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

  const latestStatus = tc.runs?.[0]?.status;

  return (
    <div className="flex-1 overflow-hidden">
      <div className="h-full flex flex-col lg:flex-row">
        {/* Left pane: description + controls */}
        <div className="lg:w-[40%] border-b lg:border-b-0 lg:border-r border-border p-5 overflow-y-auto flex flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-4">
            <div className="min-w-0">
              <input
                value={tc.name}
                onChange={(e) => setTc({ ...tc, name: e.target.value })}
                className="text-base font-semibold bg-transparent border-none outline-none w-full truncate focus:ring-0 p-0"
              />
              <div className="flex items-center gap-2 mt-1">
                {latestStatus && <StatusBadge status={latestStatus} />}
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: tc.codeStatus === "ready" ? "var(--status-passed-bg)" : "var(--status-pending-bg)",
                    color: tc.codeStatus === "ready" ? "var(--status-passed-text)" : "var(--status-pending-text)",
                    border: `1px solid ${tc.codeStatus === "ready" ? "var(--status-passed-border)" : "var(--status-pending-border)"}`,
                  }}
                >
                  {tc.codeStatus === "ready" ? "Code ready" : "No code"}
                </span>
              </div>
            </div>
            <button
              onClick={onDelete}
              className="p-1.5 rounded-md hover:bg-accent text-destructive transition-colors shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Description */}
          <div className="mb-3">
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold block mb-1.5">
              Description
            </label>
            <textarea
              value={tc.freeText}
              onChange={(e) => setTc({ ...tc, freeText: e.target.value })}
              placeholder="Describe the test steps in plain language..."
              rows={6}
              className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring leading-relaxed"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2 mb-4">
            <button
              onClick={() => onRun("test", testCaseId)}
              disabled={tc.codeStatus !== "ready"}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              <Play className="h-3 w-3" /> Run
            </button>
            <button
              onClick={() => onRun("test", testCaseId, true)}
              disabled={tc.codeStatus !== "ready"}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              <Eye className="h-3 w-3" /> Watch
            </button>
            <button
              onClick={generate}
              disabled={generating || !tc.freeText?.trim()}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-secondary hover:bg-accent transition-colors disabled:opacity-50"
            >
              {generating ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {tc.generatedCode ? "Regenerate" : "Generate"}
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-secondary hover:bg-accent transition-colors disabled:opacity-50"
            >
              <Save className="h-3 w-3" /> {saving ? "Saving..." : "Save"}
            </button>
          </div>

          {/* Run history */}
          <div className="mt-auto pt-4 border-t border-border">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
              Run History
            </div>
            {tc.runs?.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {tc.runs.map((run: any) => (
                  <details key={run.id} className="group">
                    <summary className="flex items-center justify-between cursor-pointer py-1 text-xs">
                      <StatusBadge status={run.status} />
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="h-2.5 w-2.5" />
                        {new Date(run.startedAt).toLocaleString()}
                      </span>
                    </summary>
                    {run.errorMessage && (
                      <div
                        className="mt-1 rounded-md p-2 text-[11px] font-mono"
                        style={{
                          backgroundColor: "var(--status-failed-bg)",
                          border: "1px solid var(--status-failed-border)",
                          color: "var(--status-failed-text)",
                        }}
                      >
                        {run.errorMessage}
                      </div>
                    )}
                    {run.log && (
                      <pre className="mt-1 bg-input border border-border rounded-md p-2 text-[10px] font-mono overflow-auto max-h-32 whitespace-pre-wrap">
                        {run.log}
                      </pre>
                    )}
                  </details>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No runs yet.</p>
            )}
          </div>
        </div>

        {/* Right pane: code */}
        <div className="lg:w-[60%] p-5 overflow-y-auto flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Generated Code
              </span>
            </div>
            {tc.generatedCode && (
              <button
                onClick={() => {
                  if (editingCode) {
                    setEditableCode(tc.generatedCode);
                  }
                  setEditingCode(!editingCode);
                }}
                className={`text-[10px] px-2 py-1 rounded-md transition-colors ${
                  editingCode
                    ? "bg-primary/10 text-primary"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {editingCode ? "Cancel" : "Edit"}
              </button>
            )}
          </div>

          {editingCode ? (
            <div className="flex-1 flex flex-col gap-3">
              <textarea
                value={editableCode}
                onChange={(e) => setEditableCode(e.target.value)}
                className="flex-1 min-h-[300px] bg-input border border-border rounded-md px-3 py-2 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring leading-relaxed"
              />
              <button
                onClick={save}
                disabled={saving}
                className="self-start flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <Save className="h-3 w-3" /> {saving ? "Saving..." : "Save Code"}
              </button>
            </div>
          ) : tc.generatedCode ? (
            <pre className="flex-1 text-xs font-mono bg-card border border-border rounded-md p-4 overflow-auto whitespace-pre-wrap leading-relaxed">
              {tc.generatedCode}
            </pre>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Sparkles className="h-8 w-8 mx-auto mb-3" style={{ color: "var(--status-pending-text)" }} />
                <p className="text-sm text-muted-foreground">No code generated yet.</p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  Write a description and click &ldquo;Generate&rdquo;.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. Clicking a test shows split pane with description left, code right.

- [ ] **Step 3: Commit**

```bash
git add components/views/test-detail.tsx
git commit -m "feat: redesign test detail as split pane layout"
```

---

## Chunk 4: Modals & Cleanup

### Task 8: Settings Modal

**Files:**
- Modify: `components/views/settings.tsx`

- [ ] **Step 1: Convert settings to a modal dialog**

Rewrite `components/views/settings.tsx` to render as a modal overlay with backdrop blur instead of a full page view. It already receives `onClose` as a prop.

```tsx
"use client";

import { useState, useEffect } from "react";
import { X, Save } from "lucide-react";

type Props = {
  onClose: () => void;
};

export function SettingsView({ onClose }: Props) {
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings);
  }, []);

  const save = async () => {
    setSaving(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-lg mx-4 bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">Settings</h2>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        {!settings ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
        ) : (
          <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
            {/* AI Provider */}
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1.5">AI Provider</label>
              <div className="space-y-1.5">
                {[
                  { value: "claude-cli", label: "Claude Code CLI", desc: "No API key needed" },
                  { value: "anthropic", label: "Anthropic API", desc: "Requires API key" },
                  { value: "openai", label: "OpenAI API", desc: "Requires API key" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-3 p-2.5 rounded-md border cursor-pointer transition-colors ${
                      settings.aiProvider === opt.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="aiProvider"
                      value={opt.value}
                      checked={settings.aiProvider === opt.value}
                      onChange={(e) => setSettings({ ...settings, aiProvider: e.target.value })}
                      className="accent-primary"
                    />
                    <div>
                      <div className="text-sm font-medium">{opt.label}</div>
                      <div className="text-[11px] text-muted-foreground">{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* API Keys */}
            {settings.aiProvider === "anthropic" && (
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Anthropic API Key</label>
                <input
                  type="password"
                  value={settings.anthropicApiKey || ""}
                  onChange={(e) => setSettings({ ...settings, anthropicApiKey: e.target.value })}
                  placeholder="sk-ant-..."
                  className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            )}
            {settings.aiProvider === "openai" && (
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">OpenAI API Key</label>
                <input
                  type="password"
                  value={settings.openaiApiKey || ""}
                  onChange={(e) => setSettings({ ...settings, openaiApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            )}

            {/* Defaults */}
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Default Extension Path</label>
              <input
                value={settings.defaultExtensionPath || ""}
                onChange={(e) => setSettings({ ...settings, defaultExtensionPath: e.target.value })}
                placeholder="../iframe-bridge-extension"
                className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.defaultHeadless ?? true}
                onChange={(e) => setSettings({ ...settings, defaultHeadless: e.target.checked })}
                className="rounded border-border accent-primary"
              />
              <span className="text-sm">Run headless by default</span>
            </label>
          </div>
        )}

        {/* Footer */}
        {settings && (
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-border">
            <button
              onClick={onClose}
              className="text-xs px-3 py-1.5 rounded-md bg-secondary hover:bg-accent transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <Save className="h-3 w-3" /> {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. Settings gear opens a modal overlay.

- [ ] **Step 3: Commit**

```bash
git add components/views/settings.tsx
git commit -m "feat: convert settings to modal dialog"
```

---

### Task 9: Block Detail Modal

**Files:**
- Modify: `components/views/block-detail.tsx`

- [ ] **Step 1: Convert block detail to a modal**

Rewrite `components/views/block-detail.tsx` as a modal dialog for editing block settings. Remove the scope list (that's now in the sidebar). Change the props to accept `onClose` instead of navigation props.

```tsx
"use client";

import { useState, useEffect } from "react";
import { X, Save, KeyRound, Loader2, Check, Shield } from "lucide-react";

type Props = {
  blockId: string;
  onClose: () => void;
  onRefresh: () => void;
};

export function BlockDetail({ blockId, onClose, onRefresh }: Props) {
  const [block, setBlock] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [authMessage, setAuthMessage] = useState("");

  useEffect(() => {
    fetch(`/api/blocks/${blockId}`).then((r) => r.json()).then(setBlock);
  }, [blockId]);

  const save = async () => {
    setSaving(true);
    await fetch(`/api/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: block.name, startUrl: block.startUrl, authRequired: block.authRequired }),
    });
    setSaving(false);
    onRefresh();
    onClose();
  };

  const handleAuth = async () => {
    if (!block.startUrl) { setAuthMessage("Set a Start URL first."); return; }
    setAuthenticating(true);
    setAuthMessage("");
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blockId }),
      });
      const data = await res.json();
      setAuthMessage(data.error ? `Error: ${data.error}` : "Browser opened. Log in and close when done.");
    } catch (err) {
      setAuthMessage(`Failed: ${err}`);
    } finally {
      setAuthenticating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg mx-4 bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">Block Settings</h2>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        {!block ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
        ) : (
          <div className="p-5 space-y-4">
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Name</label>
              <input
                value={block.name}
                onChange={(e) => setBlock({ ...block, name: e.target.value })}
                className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Start URL</label>
              <input
                value={block.startUrl}
                onChange={(e) => setBlock({ ...block, startUrl: e.target.value })}
                placeholder="https://example.com"
                className="w-full bg-input border border-border rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Auth */}
            <div className="border-t border-border pt-4 space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={block.authRequired}
                  onChange={(e) => setBlock({ ...block, authRequired: e.target.checked })}
                  className="rounded border-border accent-primary"
                />
                <span className="text-sm">Authentication required</span>
              </label>
              {block.authRequired && (
                <div className="space-y-2">
                  <button
                    onClick={handleAuth}
                    disabled={authenticating}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-secondary hover:bg-accent transition-colors disabled:opacity-50"
                  >
                    {authenticating ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : block.authStoragePath ? (
                      <Shield className="h-3 w-3" />
                    ) : (
                      <KeyRound className="h-3 w-3" />
                    )}
                    {authenticating ? "Launching..." : block.authStoragePath ? "Re-authenticate" : "Authenticate"}
                  </button>
                  {block.authStoragePath && (
                    <p className="text-xs flex items-center gap-1" style={{ color: "var(--status-passed-text)" }}>
                      <Check className="h-3 w-3" /> Auth saved
                    </p>
                  )}
                  {authMessage && (
                    <p className={`text-xs ${authMessage.startsWith("Error") || authMessage.startsWith("Failed") ? "text-destructive" : "text-muted-foreground"}`}>
                      {authMessage}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {block && (
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-border">
            <button onClick={onClose} className="text-xs px-3 py-1.5 rounded-md bg-secondary hover:bg-accent transition-colors">
              Cancel
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <Save className="h-3 w-3" /> {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. "Edit Block" in sidebar dropdown opens block settings modal.

- [ ] **Step 3: Commit**

```bash
git add components/views/block-detail.tsx
git commit -m "feat: convert block detail to modal dialog"
```

---

### Task 10: Remove Unused Components & Final Cleanup

**Files:**
- Delete: `components/views/scope-detail.tsx`
- Delete: `components/views/section-detail.tsx`
- Modify: `app/page.tsx` (remove dead imports)

- [ ] **Step 1: Remove unused view components**

Delete `components/views/scope-detail.tsx` and `components/views/section-detail.tsx` — their functionality is now in `components/scope-content.tsx`.

- [ ] **Step 2: Clean up page.tsx imports**

Verify `app/page.tsx` has no imports of `ScopeDetail` or `SectionDetail`. Remove any remaining references.

- [ ] **Step 3: Verify build and test full flow**

Run: `npm run build`
Expected: Build succeeds with zero errors. Test the full flow:
1. App loads with sidebar showing first block's scopes
2. Click a scope — main area shows sections and test list
3. Click a test — split pane with description left, code right
4. Theme toggle works (dark/light)
5. Settings gear opens modal
6. "Edit Block" in dropdown opens block settings modal

- [ ] **Step 4: Commit**

```bash
git add -u
git commit -m "refactor: remove unused scope-detail and section-detail components"
```
