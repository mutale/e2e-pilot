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
    eventSource.onerror = () => {
      // Reconnect handled by browser automatically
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
