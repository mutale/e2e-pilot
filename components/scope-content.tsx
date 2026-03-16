"use client";

import { useState, useEffect, useRef } from "react";
import {
  Play,
  ChevronDown,
  ChevronRight,
  Plus,
  Upload,
  Check,
  X,
  Loader2,
  FlaskConical,
} from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  scopeId: string;
  tree: TreeNode[];
  onSelectTest: (id: string) => void;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onRefresh: () => void;
  onAdd: (parentId: string, childType: string) => void;
};

function StatusDot({ status }: { status?: string }) {
  const styles: Record<string, React.CSSProperties> = {
    passed: { backgroundColor: "var(--status-passed-text)" },
    failed: { backgroundColor: "var(--status-failed-text)" },
    running: { backgroundColor: "var(--status-running)" },
    error: { backgroundColor: "#f97316" },
  };
  const extra = status === "running" ? " animate-pulse" : "";
  return (
    <div
      className={`w-2 h-2 rounded-full shrink-0${extra}`}
      style={styles[status || ""] || { backgroundColor: "var(--status-pending-text)" }}
    />
  );
}

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, React.CSSProperties> = {
    passed: {
      backgroundColor: "var(--status-passed-bg)",
      borderColor: "var(--status-passed-border)",
      color: "var(--status-passed-text)",
    },
    failed: {
      backgroundColor: "var(--status-failed-bg)",
      borderColor: "var(--status-failed-border)",
      color: "var(--status-failed-text)",
    },
    running: {
      backgroundColor: "rgba(59,130,246,0.1)",
      borderColor: "rgba(59,130,246,0.3)",
      color: "var(--status-running)",
    },
    error: {
      backgroundColor: "rgba(249,115,22,0.1)",
      borderColor: "rgba(249,115,22,0.3)",
      color: "#f97316",
    },
  };
  const s = map[status || ""] || {
    backgroundColor: "var(--status-pending-bg)",
    borderColor: "var(--status-pending-border)",
    color: "var(--status-pending-text)",
  };
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "Pending";
  return (
    <span
      className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border"
      style={s}
    >
      {status === "passed" && <Check className="h-3 w-3" />}
      {status === "failed" && <X className="h-3 w-3" />}
      {status === "running" && <Loader2 className="h-3 w-3 animate-spin" />}
      {label}
    </span>
  );
}

export function ScopeContent({ scopeId, tree, onSelectTest, onRun, onRefresh, onAdd }: Props) {
  const [scope, setScope] = useState<any>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const uploadRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Find scope node in tree
  let scopeNode: TreeNode | undefined;
  for (const block of tree) {
    scopeNode = block.children?.find((s) => s.id === scopeId);
    if (scopeNode) break;
  }

  // Fetch editable scope data
  useEffect(() => {
    if (!scopeId) return;
    fetch(`/api/scopes/${scopeId}`)
      .then((r) => r.json())
      .then((data) => setScope(data));
  }, [scopeId]);

  if (!scopeNode) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Scope not found.
      </div>
    );
  }

  if (!scope) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="gradient-spinner mr-2" /> <span className="text-sm">Loading...</span>
      </div>
    );
  }

  const sections = scopeNode.children || [];

  const handleSave = async () => {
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

  const handleUpload = async (sectionId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("sectionId", sectionId);
    await fetch("/api/upload", { method: "POST", body: formData });
    onRefresh();
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Scope Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{scopeNode.name}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {sections.length} section{sections.length !== 1 ? "s" : ""} &middot;{" "}
              {sections.reduce((acc, s) => acc + (s.children?.length || 0), 0)} test
              {sections.reduce((acc, s) => acc + (s.children?.length || 0), 0) !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setConfigOpen((o) => !o)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
            >
              Configure
              {configOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              onClick={() => onRun("scope", scopeId)}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
            >
              <Play className="h-3.5 w-3.5" /> Run All
            </button>
          </div>
        </div>

        {/* Collapsible Config Panel */}
        {configOpen && (
          <div className="bg-card border border-border rounded-lg p-5 space-y-4 card-shadow">
            <h3 className="text-sm font-medium">Scope Configuration</h3>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Name</label>
              <input
                value={scope.name || ""}
                onChange={(e) => setScope({ ...scope, name: e.target.value })}
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Navigation Steps</label>
              <textarea
                value={scope.navigationSteps || ""}
                onChange={(e) => setScope({ ...scope, navigationSteps: e.target.value })}
                placeholder="e.g. Go to /login, enter credentials, click Sign In..."
                rows={4}
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Extension Path</label>
              <input
                value={scope.extensionPath || ""}
                onChange={(e) => setScope({ ...scope, extensionPath: e.target.value })}
                placeholder="/path/to/extension"
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="useBridge"
                type="checkbox"
                checked={!!scope.useBridge}
                onChange={(e) => setScope({ ...scope, useBridge: e.target.checked })}
                className="rounded border-border"
              />
              <label htmlFor="useBridge" className="text-sm">
                Use Bridge
              </label>
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}

        {/* Sections */}
        <p className="text-xs text-muted-foreground">Sections group related test cases together. Each test describes a user scenario in plain language.</p>
        {sections.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-lg p-10 text-center space-y-3 card-shadow">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto"
              style={{ background: "var(--gradient-accent)", opacity: 0.15 }}
            >
              <FlaskConical className="h-6 w-6" style={{ color: "var(--primary)" }} />
            </div>
            <p className="text-sm text-muted-foreground font-medium">No sections yet</p>
            <p className="text-xs text-muted-foreground/60">Add a section to start organizing your tests.</p>
            <button
              onClick={() => onAdd(scopeId, "section")}
              className="inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" /> Add Section
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {sections.map((section) => {
              const tests = section.children || [];
              return (
                <div key={section.id} className="space-y-1">
                  {/* Section header */}
                  <div className="flex items-center justify-between py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {section.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ({tests.length} test{tests.length !== 1 ? "s" : ""})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {/* Hidden file input per section */}
                      <input
                        ref={(el) => { uploadRefs.current[section.id] = el; }}
                        type="file"
                        className="hidden"
                        accept=".txt,.md,.pdf,.doc,.docx"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUpload(section.id, file);
                          e.target.value = "";
                        }}
                      />
                      <button
                        onClick={() => uploadRefs.current[section.id]?.click()}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                      >
                        <Upload className="h-3 w-3" /> Upload
                      </button>
                      <button
                        onClick={() => onAdd(section.id, "test")}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="h-3 w-3" /> Add Test
                      </button>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-border" />

                  {/* Tests */}
                  {tests.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-3 pl-2">No tests in this section.</p>
                  ) : (
                    <div className="space-y-0.5">
                      {tests.map((test) => (
                        <button
                          key={test.id}
                          onClick={() => onSelectTest(test.id)}
                          className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-accent transition-all text-left group"
                        >
                          <StatusDot status={test.status} />
                          <span className="flex-1 text-sm truncate group-hover:text-foreground">
                            {test.name}
                          </span>
                          <StatusBadge status={test.status} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Add Section link */}
            <button
              onClick={() => onAdd(scopeId, "section")}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add Section
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
