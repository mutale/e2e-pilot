"use client";

import { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { TopBar, type Breadcrumb } from "@/components/top-bar";
import { Sidebar } from "@/components/sidebar";
import { Dashboard } from "@/components/views/dashboard";
import { BlockDetail } from "@/components/views/block-detail";
import { TestDetail } from "@/components/views/test-detail";
import { SettingsView } from "@/components/views/settings";
import { ScopeContent } from "@/components/scope-content";
import { BlockPage } from "@/components/views/block-page";
import { CreateDialog } from "@/components/create-dialog";
import { InvestigationPanel } from "@/components/investigation-panel";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { WorkspaceSettingsView } from "@/components/views/workspace-settings";
import { useTreeData } from "@/lib/hooks/use-tree-data";
import { useWorkspace } from "@/lib/hooks/use-workspace";
import { useRunProgress } from "@/lib/hooks/use-run-progress";

type AppState = {
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  selectedTestId: string | null;
  modal: "settings" | "block-edit" | "workspace-settings" | null;
};

function HomeContent() {
  const { tree, loading, refresh } = useTreeData();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const { workspaces, current: currentWorkspace, currentId: currentWorkspaceId, switchWorkspace, refresh: refreshWorkspaces } = useWorkspace();

  const [state, setState] = useState<AppState>({
    selectedBlockId: null,
    selectedScopeId: null,
    selectedTestId: null,
    modal: null,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<{ valid: boolean; manifest?: { name: string; version: string } } | null>(null);
  const [createDialog, setCreateDialog] = useState<{
    type: "block" | "scope" | "section" | "test";
    parentId?: string;
  } | null>(null);
  const [investigatingBlock, setInvestigatingBlock] = useState<{ id: string; name: string } | null>(null);

  // Build URL from state
  function buildUrl(s: AppState): string {
    if (s.selectedTestId && s.selectedScopeId && s.selectedBlockId) {
      return `/block/${s.selectedBlockId}/scope/${s.selectedScopeId}/test/${s.selectedTestId}`;
    }
    if (s.selectedScopeId && s.selectedBlockId) {
      return `/block/${s.selectedBlockId}/scope/${s.selectedScopeId}`;
    }
    if (s.selectedBlockId) {
      return `/block/${s.selectedBlockId}`;
    }
    return "/";
  }

  // Parse URL to state
  function parseUrl(pathname: string): Partial<AppState> {
    // /block/{blockId}/scope/{scopeId}/test/{testId}
    const testMatch = pathname.match(/^\/block\/([^/]+)\/scope\/([^/]+)\/test\/([^/]+)/);
    if (testMatch) return { selectedBlockId: testMatch[1], selectedScopeId: testMatch[2], selectedTestId: testMatch[3] };

    const scopeMatch = pathname.match(/^\/block\/([^/]+)\/scope\/([^/]+)/);
    if (scopeMatch) return { selectedBlockId: scopeMatch[1], selectedScopeId: scopeMatch[2], selectedTestId: null };

    const blockMatch = pathname.match(/^\/block\/([^/]+)/);
    if (blockMatch) return { selectedBlockId: blockMatch[1], selectedScopeId: null, selectedTestId: null };

    return { selectedBlockId: null, selectedScopeId: null, selectedTestId: null };
  }

  // Initialize state from URL on mount
  useEffect(() => {
    const parsed = parseUrl(window.location.pathname);
    // Also check legacy query string format
    const blockId = searchParams.get("block");
    const scopeId = searchParams.get("scope");
    const testId = searchParams.get("test");

    if (parsed.selectedBlockId) {
      setState((s) => ({ ...s, ...parsed }));
    } else if (blockId || scopeId || testId) {
      setState((s) => ({
        ...s,
        selectedBlockId: blockId || s.selectedBlockId,
        selectedScopeId: scopeId || s.selectedScopeId,
        selectedTestId: testId || s.selectedTestId,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync state to URL using pushState (not replace!)
  useEffect(() => {
    const newUrl = buildUrl(state);
    if (window.location.pathname !== newUrl) {
      window.history.pushState({}, "", newUrl);
    }
  }, [state.selectedBlockId, state.selectedScopeId, state.selectedTestId]);

  // Listen for browser back/forward
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseUrl(window.location.pathname);
      setState((s) => ({ ...s, ...parsed, modal: s.modal }));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Run progress tracking (replaces old SSE listener)
  const { progressByBlock, runToast, runSummaries, clearRunSummary, setRefreshFn, getScopeProgress, getSectionProgress, activeTestIds } = useRunProgress(tree);

  // Wire up refresh so the hook can call it on every SSE event
  useEffect(() => {
    setRefreshFn(refresh);
  }, [refresh, setRefreshFn]);

  // Fetch bridge status on mount + every 30s
  useEffect(() => {
    const fetchStatus = () => {
      fetch("/api/bridge/status")
        .then((r) => r.json())
        .then(setBridgeStatus)
        .catch(() => {});
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  // Navigation handlers
  const selectBlock = useCallback((blockId: string) => {
    setState((s) => ({ ...s, selectedBlockId: blockId, selectedScopeId: null, selectedTestId: null }));
  }, []);

  const selectScope = useCallback((scopeId: string) => {
    setState((s) => ({ ...s, selectedScopeId: scopeId, selectedTestId: null }));
    setSidebarOpen(false);
  }, []);

  const selectTest = useCallback((testId: string) => {
    setState((s) => ({ ...s, selectedTestId: testId }));
  }, []);

  const goHome = useCallback(() => {
    setState((s) => ({ ...s, selectedBlockId: null, selectedScopeId: null, selectedTestId: null }));
    setSidebarOpen(false);
  }, []);

  const openModal = useCallback((modal: AppState["modal"]) => {
    setState((s) => ({ ...s, modal }));
  }, []);

  const closeModal = useCallback(() => {
    setState((s) => ({ ...s, modal: null }));
  }, []);

  // Legacy navigate handler used by TopBar breadcrumbs
  const handleNavigate = useCallback((id: string, type: string) => {
    if (type === "block") selectBlock(id);
    else if (type === "scope") selectScope(id);
    else if (type === "test") selectTest(id);
  }, [selectBlock, selectScope, selectTest]);

  // Creation dialog confirm handler
  const handleCreateConfirm = useCallback(async (name: string, startUrl?: string) => {
    if (!createDialog) return;
    const { type, parentId } = createDialog;

    let url: string;
    let body: Record<string, string>;
    if (type === "block") {
      url = "/api/blocks";
      body = { name, startUrl: startUrl || "" };
    } else if (type === "scope") {
      url = "/api/scopes";
      body = { blockId: parentId!, name };
    } else if (type === "section") {
      url = "/api/sections";
      body = { scopeId: parentId!, name };
    } else {
      url = "/api/test-cases";
      body = { sectionId: parentId!, name };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const created = await res.json();
    await refresh();
    setCreateDialog(null);

    // If block was created with a URL, trigger investigation
    if (type === "block" && startUrl) {
      setInvestigatingBlock({ id: created.id, name });
      return;
    }

    // Navigate to the new item
    if (type === "block") selectBlock(created.id);
    else if (type === "scope") selectScope(created.id);
    else if (type === "test") selectTest(created.id);
  }, [createDialog, refresh, selectBlock, selectScope, selectTest]);

  const handleDeleteTest = useCallback(async (testId: string) => {
    if (!confirm("Delete this test? This cannot be undone.")) return;
    await fetch(`/api/test-cases/${testId}`, { method: "DELETE" });
    await refresh();
    setState((s) => ({ ...s, selectedTestId: null }));
  }, [refresh]);

  const handleDeleteBlock = useCallback(async (blockId: string) => {
    if (!confirm("Delete this block and all its tests? This cannot be undone.")) return;
    await fetch(`/api/blocks/${blockId}`, { method: "DELETE" });
    await refresh();
    goHome();
  }, [refresh, goHome]);

  const handleEditBlock = useCallback((blockId: string) => {
    selectBlock(blockId);
    openModal("block-edit");
  }, [selectBlock, openModal]);

  const handleRenameScope = useCallback(async (scopeId: string, newName: string) => {
    await fetch(`/api/scopes/${scopeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    refresh();
  }, [refresh]);

  const handleDeleteScope = useCallback(async (scopeId: string) => {
    if (!confirm("Delete this scope and all its tests? This cannot be undone.")) return;
    await fetch(`/api/scopes/${scopeId}`, { method: "DELETE" });
    await refresh();
    setState((s) => ({ ...s, selectedScopeId: null, selectedTestId: null }));
  }, [refresh]);

  const handleRun = useCallback(async (targetType: string, targetId: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => {
    await fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, headed: headed ?? false, skipAuth: skipAuth ?? false, runMode: runMode || "functional" }),
    });
    refresh();
  }, [refresh]);

  // Build breadcrumbs from current state
  const breadcrumbs = useMemo((): Breadcrumb[] => {
    const crumbs: Breadcrumb[] = [];
    if (!state.selectedBlockId && !state.selectedScopeId && !state.selectedTestId) return crumbs;

    for (const block of tree) {
      if (block.id === state.selectedBlockId || block.children?.some((s) => s.id === state.selectedScopeId)) {
        if (state.selectedBlockId || state.selectedScopeId) {
          crumbs.push({ label: block.name, id: block.id, type: "block" });
        }
        for (const scope of block.children || []) {
          if (scope.id === state.selectedScopeId) {
            crumbs.push({ label: scope.name, id: scope.id, type: "scope" });
            if (state.selectedTestId) {
              // Find test name across sections
              for (const section of scope.children || []) {
                const test = section.children?.find((t) => t.id === state.selectedTestId);
                if (test) {
                  crumbs.push({ label: test.name, id: test.id, type: "test" });
                  break;
                }
              }
            }
            return crumbs;
          }
        }
        return crumbs;
      }
    }
    return crumbs;
  }, [state.selectedBlockId, state.selectedScopeId, state.selectedTestId, tree]);

  const renderMainPanel = () => {
    if (loading) {
      return (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-3 text-muted-foreground">
            <div className="gradient-spinner" />
            <span className="text-sm">Loading...</span>
          </div>
        </div>
      );
    }

    if (state.selectedTestId) {
      return (
        <TestDetail
          testCaseId={state.selectedTestId}
          onRun={handleRun}
          onDelete={() => handleDeleteTest(state.selectedTestId!)}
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
          onAdd={(parentId, childType) => setCreateDialog({ type: childType as "section" | "test", parentId })}
          onDeleteScope={() => handleDeleteScope(state.selectedScopeId!)}
          runProgress={progressByBlock}
          getScopeProgress={getScopeProgress}
          getSectionProgress={getSectionProgress}
          activeTestIds={activeTestIds}
        />
      );
    }

    if (state.selectedBlockId) {
      return (
        <BlockPage
          blockId={state.selectedBlockId}
          tree={tree}
          onSelectScope={selectScope}
          onEditBlock={() => openModal("block-edit")}
          onDeleteBlock={() => handleDeleteBlock(state.selectedBlockId!)}
          onAddScope={() => setCreateDialog({ type: "scope", parentId: state.selectedBlockId! })}
          onRun={handleRun}
          onRefresh={refresh}
          runProgress={progressByBlock}
          getScopeProgress={getScopeProgress}
          runSummaries={runSummaries}
          onClearSummary={clearRunSummary}
        />
      );
    }

    return (
      <Dashboard
        tree={tree}
        onSelect={handleNavigate}
        onRun={handleRun}
        onAddBlock={() => setCreateDialog({ type: "block" })}
        onEditBlock={handleEditBlock}
        onDeleteBlock={handleDeleteBlock}
        runProgress={progressByBlock}
        runSummaries={runSummaries}
        onClearSummary={clearRunSummary}
      />
    );
  };

  const dialogDescriptions: Record<string, string> = {
    block: "A block represents a website or application you want to test. You'll add scopes, sections, and test cases inside it.",
    scope: "A scope is a specific area or feature of your app (e.g., 'Login Flow', 'Checkout', 'Admin Panel').",
    section: "A section groups related test cases together (e.g., 'Form Validation', 'Error Handling').",
    test: "A test case describes what to test in plain language. AI will generate the Playwright code for you.",
  };

  const dialogPlaceholders: Record<string, string> = {
    block: "My Website",
    scope: "Login Flow",
    section: "Form Validation",
    test: "User can log in with valid credentials",
  };

  return (
    <div className="flex flex-col h-screen">
      <TopBar
        breadcrumbs={breadcrumbs}
        onNavigate={handleNavigate}
        onHome={goHome}
        onOpenSettings={() => openModal("settings")}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        showHamburger={tree.length > 0 && !!state.selectedBlockId}
        bridgeStatus={bridgeStatus}
        user={session?.user}
        workspaceSwitcher={
          <WorkspaceSwitcher
            currentWorkspaceId={currentWorkspaceId}
            onSwitch={switchWorkspace}
            onHome={goHome}
            onCreate={() => {
              const name = prompt("Workspace name:");
              if (!name?.trim()) return;
              fetch("/api/workspaces", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: name.trim() }),
              })
                .then((r) => r.json())
                .then((ws) => {
                  refreshWorkspaces();
                  switchWorkspace(ws.id);
                });
            }}
          />
        }
      />
      <div className="flex flex-1 overflow-hidden">
        {/* Desktop sidebar - visible when a block is selected */}
        {tree.length > 0 && state.selectedBlockId && (
          <div className="hidden md:flex shrink-0">
            <Sidebar
              tree={tree}
              selectedBlockId={state.selectedBlockId}
              selectedScopeId={state.selectedScopeId}
              onSelectBlock={selectBlock}
              onSelectScope={selectScope}
              onAddBlock={() => setCreateDialog({ type: "block" })}
              onAddScope={(blockId) => setCreateDialog({ type: "scope", parentId: blockId })}
              onEditBlock={() => openModal("block-edit")}
              onRenameScope={handleRenameScope}
              onDeleteScope={handleDeleteScope}
            />
          </div>
        )}

        {/* Mobile sidebar overlay */}
        {sidebarOpen && tree.length > 0 && state.selectedBlockId && (
          <div className="fixed inset-0 z-40 md:hidden sidebar-overlay">
            <div
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 w-72 z-50 sidebar-slide">
              <Sidebar
                tree={tree}
                selectedBlockId={state.selectedBlockId}
                selectedScopeId={state.selectedScopeId}
                onSelectBlock={(id) => { selectBlock(id); setSidebarOpen(false); }}
                onSelectScope={(id) => { selectScope(id); setSidebarOpen(false); }}
                onAddBlock={() => { setCreateDialog({ type: "block" }); setSidebarOpen(false); }}
                onAddScope={(blockId) => { setCreateDialog({ type: "scope", parentId: blockId }); setSidebarOpen(false); }}
                onEditBlock={() => { openModal("block-edit"); setSidebarOpen(false); }}
                onRenameScope={handleRenameScope}
                onDeleteScope={handleDeleteScope}
              />
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {renderMainPanel()}
        </main>
      </div>

      {/* Modals */}
      {state.modal === "settings" && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm">
          <SettingsView onClose={closeModal} />
        </div>
      )}
      {state.modal === "block-edit" && state.selectedBlockId && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm">
          <BlockDetail
            blockId={state.selectedBlockId}
            onClose={closeModal}
            onRefresh={() => { refresh(); closeModal(); }}
          />
        </div>
      )}

      {state.modal === "workspace-settings" && currentWorkspaceId && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm">
          <WorkspaceSettingsView
            workspaceId={currentWorkspaceId}
            onClose={closeModal}
            onDeleted={() => {
              refreshWorkspaces();
              goHome();
            }}
          />
        </div>
      )}

      {/* Create Dialog */}
      {createDialog && (
        <CreateDialog
          title={`Create ${createDialog.type.charAt(0).toUpperCase() + createDialog.type.slice(1)}`}
          description={dialogDescriptions[createDialog.type]}
          placeholder={dialogPlaceholders[createDialog.type]}
          showUrl={createDialog.type === "block"}
          onConfirm={handleCreateConfirm}
          onCancel={() => setCreateDialog(null)}
        />
      )}

      {/* Investigation Panel */}
      {investigatingBlock && (
        <InvestigationPanel
          blockId={investigatingBlock.id}
          blockName={investigatingBlock.name}
          onComplete={() => {
            const id = investigatingBlock.id;
            setInvestigatingBlock(null);
            refresh();
            selectBlock(id);
          }}
          onSkip={() => {
            const id = investigatingBlock.id;
            setInvestigatingBlock(null);
            selectBlock(id);
          }}
        />
      )}

      {/* Run toast notification */}
      {runToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-card border border-border shadow-lg text-sm font-medium animate-in fade-in slide-in-from-bottom-2 max-w-md text-center">
          {runToast}
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen">
        <div className="flex items-center gap-3 text-muted-foreground">
          <div className="gradient-spinner" />
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    }>
      <HomeContent />
    </Suspense>
  );
}
