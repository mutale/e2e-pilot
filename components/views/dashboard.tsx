"use client";

import React, { useState, useEffect, useRef } from "react";
import { Globe, Check, X, Circle, Play, Plus, Rocket, FlaskConical, Sparkles, Layers, MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNode[];
  onSelect: (id: string, type: string) => void;
  onRun: (targetType: string, targetId: string) => void;
  onAddBlock: () => void;
  onEditBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
};

function countTests(node: TreeNode): { total: number; passed: number; failed: number } {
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
      className={`w-2.5 h-2.5 rounded-full${extra}`}
      style={styles[status || ""] || { backgroundColor: "var(--status-pending-text)" }}
    />
  );
}

function ProgressBar({ passed, failed, total }: { passed: number; failed: number; total: number }) {
  if (total === 0) return <div className="w-full h-1.5 bg-muted rounded-full" />;
  const passedPct = (passed / total) * 100;
  const failedPct = (failed / total) * 100;
  return (
    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden flex">
      {passedPct > 0 && (
        <div className="h-full rounded-full" style={{ width: `${passedPct}%`, backgroundColor: "var(--status-passed-text)" }} />
      )}
      {failedPct > 0 && (
        <div className="h-full rounded-full" style={{ width: `${failedPct}%`, backgroundColor: "var(--status-failed-text)" }} />
      )}
    </div>
  );
}

export function Dashboard({ tree, onSelect, onRun, onAddBlock, onEditBlock, onDeleteBlock }: Props) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    if (openMenuId) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openMenuId]);
  if (tree.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6">
          <div
            className="mx-auto w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: "var(--gradient-accent)" }}
          >
            <Rocket className="h-8 w-8 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold mb-2">Welcome to E2E Pilot</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              AI-powered end-to-end testing. Describe tests in plain text, AI generates Playwright code.
            </p>
            <p className="text-xs text-muted-foreground/70 leading-relaxed">
              Organize tests as: Block (your app) &rarr; Scope (a feature area) &rarr; Section (a group of tests) &rarr; Test Case.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
            <div className="p-3 rounded-lg bg-card border border-border card-shadow transition-all hover:border-primary/20">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center mb-2"
                style={{ background: "var(--gradient-accent)" }}
              >
                <Layers className="h-4 w-4 text-white" />
              </div>
              <p className="text-xs font-medium">Create Block</p>
              <p className="text-xs text-muted-foreground mt-0.5">Target website</p>
            </div>
            <div className="p-3 rounded-lg bg-card border border-border card-shadow transition-all hover:border-primary/20">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 bg-emerald-500/10">
                <FlaskConical className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="text-xs font-medium">Add Tests</p>
              <p className="text-xs text-muted-foreground mt-0.5">Plain text or docs</p>
            </div>
            <div className="p-3 rounded-lg bg-card border border-border card-shadow transition-all hover:border-primary/20">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2 bg-amber-500/10">
                <Sparkles className="h-4 w-4 text-amber-500" />
              </div>
              <p className="text-xs font-medium">Run with AI</p>
              <p className="text-xs text-muted-foreground mt-0.5">Auto-generated</p>
            </div>
          </div>

          <button
            onClick={onAddBlock}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-medium text-white hover:opacity-90 transition-all shadow-lg hover:shadow-xl"
            style={{ background: "var(--gradient-accent)" }}
          >
            <Plus className="h-4 w-4" />
            Create Your First Block
          </button>
        </div>
      </div>
    );
  }

  const allCounts = tree.reduce(
    (acc, block) => {
      const c = countTests(block);
      return { total: acc.total + c.total, passed: acc.passed + c.passed, failed: acc.failed + c.failed };
    },
    { total: 0, passed: 0, failed: 0 }
  );

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Test Blocks</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Each block represents a website or app you want to test.</p>
            <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1" style={{ color: "var(--status-passed-text)" }}>
                <Check className="h-3 w-3" />{allCounts.passed} passed
              </span>
              <span className="flex items-center gap-1" style={{ color: "var(--status-failed-text)" }}>
                <X className="h-3 w-3" />{allCounts.failed} failed
              </span>
              <span className="flex items-center gap-1">
                <Circle className="h-3 w-3" />{allCounts.total - allCounts.passed - allCounts.failed} pending
              </span>
            </div>
          </div>
          <button
            onClick={onAddBlock}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white hover:opacity-90 transition-all shadow-md hover:shadow-lg shrink-0"
            style={{ background: "var(--gradient-accent)" }}
          >
            <Plus className="h-3.5 w-3.5" /> New Block
          </button>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tree.map((block) => {
            const counts = countTests(block);
            const scopeCount = block.children?.length || 0;
            return (
              <div
                key={block.id}
                className="group bg-card border border-border rounded-lg p-4 cursor-pointer card-shadow card-glow transition-all"
                onClick={() => onSelect(block.id, "block")}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-sm"
                      style={{ background: "var(--gradient-accent)" }}
                    >
                      <Globe className="h-4.5 w-4.5 text-white" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3 className="font-medium text-sm truncate">{block.name}</h3>
                        <StatusDot status={block.status} />
                      </div>
                      <span className="text-xs text-muted-foreground">{scopeCount} scope{scopeCount !== 1 ? "s" : ""}</span>
                    </div>
                  </div>
                  <div className="relative" ref={openMenuId === block.id ? menuRef : undefined}>
                    <button
                      className="p-1 rounded hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                      onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === block.id ? null : block.id); }}
                      aria-label="Block options"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {openMenuId === block.id && (
                      <div className="absolute right-0 top-7 z-20 w-40 bg-popover border border-border rounded-lg shadow-lg py-1 text-sm">
                        <button
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-secondary transition-colors text-left"
                          onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); onEditBlock(block.id); }}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit Block
                        </button>
                        <button
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-secondary transition-colors text-left text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(null);
                            onDeleteBlock(block.id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete Block
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <ProgressBar passed={counts.passed} failed={counts.failed} total={counts.total} />

                <div className="flex items-center justify-between mt-3">
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1" style={{ color: "var(--status-passed-text)" }}>
                      <Check className="h-3 w-3" />{counts.passed}
                    </span>
                    <span className="flex items-center gap-1" style={{ color: "var(--status-failed-text)" }}>
                      <X className="h-3 w-3" />{counts.failed}
                    </span>
                    <span className="text-muted-foreground">{counts.total} total</span>
                  </div>
                  <button
                    className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-all font-medium"
                    onClick={(e) => { e.stopPropagation(); onRun("block", block.id); }}
                  >
                    <Play className="h-3 w-3" /> Run
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
