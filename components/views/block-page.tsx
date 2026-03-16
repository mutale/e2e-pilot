"use client";

import { useState, useEffect } from "react";
import {
  Globe, ExternalLink, Play, Pencil, Trash2, Plus, Shield, AppWindow, ArrowRight,
} from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  blockId: string;
  tree: TreeNode[];
  onSelectScope: (id: string) => void;
  onEditBlock: () => void;
  onDeleteBlock: () => void;
  onAddScope: () => void;
  onRun: (targetType: string, targetId: string) => void;
  onRefresh: () => void;
};

function countScopeTests(scope: TreeNode): { total: number; passed: number; failed: number } {
  const counts = { total: 0, passed: 0, failed: 0 };
  scope.children?.forEach((section) => {
    section.children?.forEach((test) => {
      counts.total++;
      if (test.status === "passed") counts.passed++;
      if (test.status === "failed" || test.status === "error") counts.failed++;
    });
  });
  return counts;
}

export function BlockPage({
  blockId, tree, onSelectScope, onEditBlock, onDeleteBlock, onAddScope, onRun, onRefresh,
}: Props) {
  const [block, setBlock] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/blocks/${blockId}`).then((r) => r.json()).then(setBlock);
  }, [blockId]);

  const blockNode = tree.find((b) => b.id === blockId);
  const scopes = blockNode?.children || [];

  if (!block) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="gradient-spinner" />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Block header */}
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-md"
            style={{ background: "var(--gradient-accent)" }}
          >
            <Globe className="h-6 w-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-semibold truncate">{block.name}</h2>
            {block.startUrl ? (
              <a
                href={block.startUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 mt-0.5 truncate transition-colors"
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                {block.startUrl}
              </a>
            ) : (
              <p className="text-sm text-muted-foreground mt-0.5">No URL configured</p>
            )}
            {block.authRequired && (
              <div className="flex items-center gap-1 mt-1">
                <Shield className="h-3 w-3" style={{ color: block.authStoragePath ? "var(--status-passed-text)" : "var(--status-pending-text)" }} />
                <span className="text-xs text-muted-foreground">
                  {block.authStoragePath ? "Auth configured" : "Auth required (not set up)"}
                </span>
              </div>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => onRun("block", blockId)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition-all"
              style={{ background: "var(--gradient-accent)" }}
            >
              <Play className="h-3 w-3" /> Run All
            </button>
            <button
              onClick={onEditBlock}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
            >
              <Pencil className="h-3 w-3" /> Edit
            </button>
            <button
              onClick={onDeleteBlock}
              className="p-1.5 rounded-lg hover:bg-accent text-destructive transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Scopes section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Scopes
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">Different areas or features of your application to test independently.</p>
            </div>
            <button
              onClick={onAddScope}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
            >
              <Plus className="h-3 w-3" /> Add Scope
            </button>
          </div>

          {scopes.length === 0 ? (
            <div className="border border-dashed border-border rounded-lg p-8 text-center card-shadow">
              <div
                className="mx-auto w-12 h-12 rounded-xl flex items-center justify-center mb-3"
                style={{ background: "var(--gradient-accent)", opacity: 0.2 }}
              >
                <AppWindow className="h-6 w-6 text-white" />
              </div>
              <p className="text-sm text-muted-foreground mb-1">No scopes yet.</p>
              <p className="text-xs text-muted-foreground/60 mb-4">
                A scope represents a section of your app to test.
              </p>
              <button
                onClick={onAddScope}
                className="inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg text-white hover:opacity-90 transition-all"
                style={{ background: "var(--gradient-accent)" }}
              >
                <Plus className="h-3.5 w-3.5" /> Create First Scope
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scopes.map((scope) => {
                const counts = countScopeTests(scope);
                const sectionCount = scope.children?.length || 0;
                return (
                  <button
                    key={scope.id}
                    onClick={() => onSelectScope(scope.id)}
                    className="group bg-card border border-border rounded-lg p-4 text-left card-shadow card-glow transition-all"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AppWindow className="h-4 w-4 text-primary shrink-0" />
                        <span className="text-sm font-medium truncate">{scope.name}</span>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-primary transition-colors shrink-0" />
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{sectionCount} section{sectionCount !== 1 ? "s" : ""}</span>
                      <span>{counts.total} test{counts.total !== 1 ? "s" : ""}</span>
                      {counts.passed > 0 && (
                        <span style={{ color: "var(--status-passed-text)" }}>{counts.passed} passed</span>
                      )}
                      {counts.failed > 0 && (
                        <span style={{ color: "var(--status-failed-text)" }}>{counts.failed} failed</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
