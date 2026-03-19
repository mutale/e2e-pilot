"use client";

import React, { useState, useEffect, useRef } from "react";
import { Globe, Check, X, Circle, Play, PlayCircle, Plus, Rocket, FlaskConical, Sparkles, Layers, MoreVertical, Pencil, Trash2, Shield, ShieldAlert, CheckCircle2, XCircle, AlertCircle, Loader2, ChevronDown, Eye } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";
import type { RunProgress, RunSummaryData } from "@/lib/hooks/use-run-progress";
import { ResultsOverview } from "@/components/results-overview";
import { Tooltip } from "@/components/ui/tooltip";

function BlockIcon({ blockId }: { blockId: string }) {
  const [hasIcon, setHasIcon] = useState(true);
  if (!hasIcon) return <Globe className="h-5 w-5 text-white" />;
  return (
    <img
      src={`/api/blocks/${blockId}/favicon`}
      alt=""
      className="w-6 h-6"
      onError={() => setHasIcon(false)}
    />
  );
}

type Props = {
  tree: TreeNode[];
  onSelect: (id: string, type: string) => void;
  onRun: (targetType: string, targetId: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => void;
  onAddBlock: () => void;
  onEditBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  runProgress?: Record<string, RunProgress>;
  runSummaries?: Record<string, RunSummaryData>;
  onClearSummary?: (blockId: string) => void;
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
  if (status === "passed") return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />;
  if (status === "failed") return <XCircle className="w-3.5 h-3.5 text-red-500" />;
  if (status === "running") return <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-pulse" />;
  if (status === "error") return <AlertCircle className="w-3.5 h-3.5 text-orange-500" />;
  return <Circle className="w-3.5 h-3.5 text-muted-foreground" />;
}

function ProgressBar({ passed, failed, total }: { passed: number; failed: number; total: number }) {
  if (total === 0) return <div className="w-full h-2 bg-muted rounded-full" />;
  const passedPct = (passed / total) * 100;
  const failedPct = (failed / total) * 100;
  const hasBoth = passedPct > 0 && failedPct > 0;
  return (
    <div className="w-full h-2 bg-muted rounded-full overflow-hidden flex">
      {passedPct > 0 && (
        <div
          className={`h-full transition-all duration-500 ${hasBoth ? "rounded-l-full" : "rounded-full"}`}
          style={{ width: `${passedPct}%`, backgroundColor: "var(--status-passed-text)" }}
        />
      )}
      {failedPct > 0 && (
        <div
          className={`h-full transition-all duration-500 ${hasBoth ? "rounded-r-full" : "rounded-full"}`}
          style={{ width: `${failedPct}%`, backgroundColor: "var(--status-failed-text)" }}
        />
      )}
    </div>
  );
}

function RunDropdown({ blockId, onRun }: { blockId: string; onRun: (type: string, id: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        className="flex items-center px-1.5 py-1.5 rounded-r-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-all border border-emerald-500/20"
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
      >
        <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-48 bg-popover border border-border rounded-lg shadow-lg z-20 py-1 text-xs" onClick={(e) => e.stopPropagation()}>
          <button
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary transition-colors text-left"
            onClick={() => { onRun("block", blockId, false, false, "functional"); setOpen(false); }}
          >
            <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />
            <div>
              <p className="font-medium">Functional Tests</p>
              <p className="text-muted-foreground text-[10px]">Run all non-security tests</p>
            </div>
          </button>
          <button
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary transition-colors text-left"
            onClick={() => { onRun("block", blockId, false, false, "security"); setOpen(false); }}
          >
            <ShieldAlert className="h-3.5 w-3.5 text-violet-500" />
            <div>
              <p className="font-medium">Security Tests</p>
              <p className="text-muted-foreground text-[10px]">Run penetration tests only</p>
            </div>
          </button>
          <div className="border-t border-border my-1" />
          <button
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary transition-colors text-left"
            onClick={() => { onRun("block", blockId, false, false, "all"); setOpen(false); }}
          >
            <PlayCircle className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <p className="font-medium">Run All</p>
              <p className="text-muted-foreground text-[10px]">Functional + Security</p>
            </div>
          </button>
          <button
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary transition-colors text-left"
            onClick={() => { onRun("block", blockId, true, false, "functional"); setOpen(false); }}
          >
            <Eye className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <p className="font-medium">Watch Mode</p>
              <p className="text-muted-foreground text-[10px]">Run with visible browser</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}

export function Dashboard({ tree, onSelect, onRun, onAddBlock, onEditBlock, onDeleteBlock, runProgress, runSummaries, onClearSummary }: Props) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const prevProgressRef = useRef<Record<string, RunProgress>>({});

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

  // Fetch AI summary when a block run transitions from active to inactive
  useEffect(() => {
    if (!runProgress) return;
    for (const [blockId, progress] of Object.entries(runProgress)) {
      const prev = prevProgressRef.current[blockId];
      // Run just completed: was active, now inactive, has completed tests
      if (prev?.active && !progress.active && progress.completed > 0 && !runSummaries?.[blockId]) {
        fetch(`/api/blocks/${blockId}/run-summary`, { method: "POST" })
          .then((r) => r.json())
          .then((data) => {
            if (data.summary) {
              // Use the hook's summary state via the parent
              // Summary will come through runSummaries prop
            }
          })
          .catch(() => {});
      }
      // New run started: clear existing summary
      if (!prev?.active && progress.active && runSummaries?.[blockId]) {
        onClearSummary?.(blockId);
      }
    }
    prevProgressRef.current = { ...runProgress };
  }, [runProgress, runSummaries, onClearSummary]);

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
                className="w-10 h-10 rounded-lg flex items-center justify-center mb-2"
                style={{ background: "var(--gradient-accent)" }}
              >
                <Layers className="h-5 w-5 text-white" />
              </div>
              <p className="text-xs font-medium">Create Block</p>
              <p className="text-xs text-muted-foreground mt-0.5">Target website</p>
            </div>
            <div className="p-3 rounded-lg bg-card border border-border card-shadow transition-all hover:border-primary/20">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-2 bg-emerald-500/10">
                <FlaskConical className="h-5 w-5 text-emerald-500" />
              </div>
              <p className="text-xs font-medium">Add Tests</p>
              <p className="text-xs text-muted-foreground mt-0.5">Plain text or docs</p>
            </div>
            <div className="p-3 rounded-lg bg-card border border-border card-shadow transition-all hover:border-primary/20">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-2 bg-amber-500/10">
                <Sparkles className="h-5 w-5 text-amber-500" />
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

        {/* Results Overview */}
        <ResultsOverview />

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tree.map((block) => {
            const counts = countTests(block);
            const scopeCount = block.children?.length || 0;
            return (
              <div
                key={block.id}
                className="group bg-card border border-border rounded-lg p-5 cursor-pointer card-shadow card-glow transition-all"
                onClick={() => onSelect(block.id, "block")}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 shadow-sm overflow-hidden"
                      style={{ background: "var(--gradient-accent)", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.1)" }}
                    >
                      <BlockIcon blockId={block.id} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3 className="font-medium text-sm truncate">{block.name}</h3>
                        {!runProgress?.[block.id]?.active && <StatusDot status={block.status} />}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        <span>{scopeCount} scope{scopeCount !== 1 ? "s" : ""}</span>
                        {block.authRequired && (() => {
                          const isExpired = block.authExpiresAt && new Date(block.authExpiresAt) < new Date();
                          const expiresAt = block.authExpiresAt ? new Date(block.authExpiresAt) : null;
                          const hoursLeft = expiresAt ? (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60) : null;
                          const expiringSoon = hoursLeft !== null && hoursLeft > 0 && hoursLeft < 24;
                          if (block.authStoragePath && !isExpired) {
                            const tip = expiringSoon
                              ? `Auth expires in ${Math.round(hoursLeft!)}h — reconfigure soon`
                              : expiresAt
                                ? `Auth configured · Expires ${expiresAt.toLocaleDateString()}`
                                : "Auth configured";
                            return (
                              <Tooltip content={tip}>
                                <span className={`flex items-center gap-0.5 ${expiringSoon ? "text-amber-500" : "text-emerald-500"}`}>
                                  <Shield className="h-3 w-3" /> Auth{expiringSoon ? " (expiring)" : ""}
                                </span>
                              </Tooltip>
                            );
                          }
                          if (block.authStoragePath && isExpired) {
                            return (
                              <Tooltip content="Authentication has expired — click to reconfigure">
                                <button
                                  onClick={(e) => { e.stopPropagation(); onEditBlock(block.id); }}
                                  className="flex items-center gap-0.5 text-red-500 hover:text-red-400 transition-colors"
                                >
                                  <ShieldAlert className="h-3 w-3" /> Auth Expired
                                </button>
                              </Tooltip>
                            );
                          }
                          return (
                            <Tooltip content="Authentication required but not configured — click to set up">
                              <button
                                onClick={(e) => { e.stopPropagation(); onEditBlock(block.id); }}
                                className="flex items-center gap-0.5 text-amber-500 hover:text-amber-400 transition-colors"
                              >
                                <ShieldAlert className="h-3 w-3" /> No Auth
                              </button>
                            </Tooltip>
                          );
                        })()}
                        {block.children?.some((s) => s.testMode === "security") && (
                          <Tooltip content="Security testing mode enabled on one or more scopes">
                          <span className="flex items-center gap-0.5 text-violet-500">
                            <Shield className="h-3 w-3" /> Pentest
                          </span>
                        </Tooltip>
                        )}
                      </div>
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

                {(() => {
                  const progress = runProgress?.[block.id];
                  if (progress?.active) {
                    return (
                      <div className="space-y-1.5">
                        {/* Progress bar with pass/fail segments */}
                        <div className="w-full h-2 bg-muted rounded-full overflow-hidden flex">
                          {progress.passed > 0 && (
                            <div className="h-full transition-all duration-500"
                              style={{ width: `${(progress.passed / progress.total) * 100}%`, backgroundColor: "var(--status-passed-text)" }} />
                          )}
                          {progress.failed > 0 && (
                            <div className="h-full transition-all duration-500"
                              style={{ width: `${(progress.failed / progress.total) * 100}%`, backgroundColor: "var(--status-failed-text)" }} />
                          )}
                        </div>
                        {/* Status text */}
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 text-primary font-medium">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            {progress.completed}/{progress.total}
                          </span>
                          <span className="flex items-center gap-2">
                            {progress.passed > 0 && (
                              <span className="flex items-center gap-0.5" style={{ color: "var(--status-passed-text)" }}>
                                <CheckCircle2 className="h-3 w-3" />{progress.passed}
                              </span>
                            )}
                            {progress.failed > 0 && (
                              <span className="flex items-center gap-0.5" style={{ color: "var(--status-failed-text)" }}>
                                <XCircle className="h-3 w-3" />{progress.failed}
                              </span>
                            )}
                          </span>
                        </div>
                        {progress.currentTestName && (
                          <p className="text-[10px] text-muted-foreground truncate">{progress.currentTestName}</p>
                        )}
                      </div>
                    );
                  }
                  return (
                    <>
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
                        <div className="relative flex items-center">
                          {/* Main Run button — runs functional tests */}
                          <button
                            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-l-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-all font-medium border border-emerald-500/20 border-r-0"
                            onClick={(e) => { e.stopPropagation(); onRun("block", block.id); }}
                          >
                            <PlayCircle className="h-3.5 w-3.5" /> Run
                          </button>
                          {/* Dropdown toggle */}
                          <RunDropdown blockId={block.id} onRun={onRun} />
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* AI Run Summary */}
                {runSummaries?.[block.id] && (
                  <div className="mt-2 flex items-center gap-2">
                    <Tooltip content={runSummaries[block.id].summary} position="bottom">
                      <div className="flex items-center gap-1.5 text-xs cursor-default">
                        {runSummaries[block.id].failed === 0 ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        ) : runSummaries[block.id].autoFixCount > 0 ? (
                          <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-red-500" />
                        )}
                        <span className="text-muted-foreground truncate max-w-[200px]">{runSummaries[block.id].summary}</span>
                      </div>
                    </Tooltip>
                    {runSummaries[block.id].actions.length > 0 && (
                      <Tooltip content={`${runSummaries[block.id].actions.length} suggested action(s)`}>
                        <button
                          onClick={(e) => { e.stopPropagation(); onSelect(block.id, "block"); }}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        >
                          {runSummaries[block.id].actions.filter((a: { fixed?: boolean }) => a.fixed).length > 0
                            ? `${runSummaries[block.id].actions.filter((a: { fixed?: boolean }) => a.fixed).length} fixed — re-run`
                            : `${runSummaries[block.id].actions.length} action(s)`}
                        </button>
                      </Tooltip>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
