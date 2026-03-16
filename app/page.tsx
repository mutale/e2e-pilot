"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { TopBar, type Breadcrumb } from "@/components/top-bar";
import { Sidebar } from "@/components/sidebar";
import { Dashboard } from "@/components/views/dashboard";
import { BlockDetail } from "@/components/views/block-detail";
import { TestDetail } from "@/components/views/test-detail";
import { SettingsView } from "@/components/views/settings";
import { ScopeContent } from "@/components/scope-content";
import { BlockPage } from "@/components/views/block-page";
import { useTreeData } from "@/lib/hooks/use-tree-data";

type AppState = {
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  selectedTestId: string | null;
  modal: "settings" | "block-edit" | null;
};

export default function Home() {
  const { tree, loading, refresh } = useTreeData();
  const [state, setState] = useState<AppState>({
    selectedBlockId: null,
    selectedScopeId: null,
    selectedTestId: null,
    modal: null,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // SSE listener for real-time updates
  useEffect(() => {
    const eventSource = new EventSource("/api/runs/events");
    eventSource.onmessage = () => {
      refresh();
    };
    eventSource.onerror = () => {
      // Reconnect handled by browser automatically
    };
    return () => eventSource.close();
  }, [refresh]);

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

  const handleAddBlock = useCallback(async () => {
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "New Block", startUrl: "" }),
    });
    const created = await res.json();
    await refresh();
    selectBlock(created.id);
  }, [refresh, selectBlock]);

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

    if (childType === "scope") {
      // When adding a scope, select the block (to show the block detail with the new scope)
      selectScope(created.id);
    } else if (childType === "test") {
      // When adding a test, keep current scope selected
      selectTest(created.id);
    }
  }, [refresh, selectScope, selectTest]);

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

  const handleRun = useCallback(async (targetType: string, targetId: string, headed?: boolean) => {
    await fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, headed: headed ?? false }),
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
          onAdd={handleAdd}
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
          onAddScope={() => handleAdd(state.selectedBlockId!, "scope")}
          onRun={handleRun}
          onRefresh={refresh}
        />
      );
    }

    return (
      <Dashboard
        tree={tree}
        onSelect={handleNavigate}
        onRun={handleRun}
        onAddBlock={handleAddBlock}
        onEditBlock={handleEditBlock}
        onDeleteBlock={handleDeleteBlock}
      />
    );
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
              onAddBlock={handleAddBlock}
              onAddScope={(blockId) => handleAdd(blockId, "scope")}
              onEditBlock={() => openModal("block-edit")}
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
                onAddBlock={() => { handleAddBlock(); setSidebarOpen(false); }}
                onAddScope={(blockId) => { handleAdd(blockId, "scope"); setSidebarOpen(false); }}
                onEditBlock={() => { openModal("block-edit"); setSidebarOpen(false); }}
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
    </div>
  );
}
