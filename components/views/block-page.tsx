"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Globe, ExternalLink, PlayCircle, Pencil, Trash2, Plus, Shield, ShieldAlert, AppWindow, ArrowRight,
  FileDown, ChevronDown, ChevronRight, Search, RefreshCw, Loader2, AlertTriangle,
  MessageSquare, Link2, Upload, Lightbulb, FileText,
  CheckSquare, Square, Check, CheckCircle2, XCircle, AlertCircle, Eye,
} from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";
import type { RunProgress, RunSummaryData } from "@/lib/hooks/use-run-progress";
import { SecurityOverview } from "@/components/security/security-overview";

function BlockIcon({ blockId, iconSize = "w-6 h-6", fallbackSize = "h-6 w-6" }: { blockId: string; iconSize?: string; fallbackSize?: string }) {
  const [hasIcon, setHasIcon] = useState(true);
  if (!hasIcon) return <Globe className={`${fallbackSize} text-white`} />;
  return (
    <img
      src={`/api/blocks/${blockId}/favicon`}
      alt=""
      className={iconSize}
      onError={() => setHasIcon(false)}
    />
  );
}

type Props = {
  blockId: string;
  tree: TreeNode[];
  onSelectScope: (id: string) => void;
  onEditBlock: () => void;
  onDeleteBlock: () => void;
  onAddScope: () => void;
  onRun: (targetType: string, targetId: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => void;
  onRefresh: () => void;
  runProgress?: Record<string, RunProgress>;
  getScopeProgress?: (scopeId: string) => RunProgress | null;
  runSummaries?: Record<string, RunSummaryData>;
  onClearSummary?: (blockId: string) => void;
};

type AppProfile = {
  description: string;
  status: "ready" | "needs_more_data" | "needs-more-data" | "failed" | null;
  features?: { id: string; name: string; description?: string }[];
  flows?: { id: string; name: string }[];
  authDetected?: boolean;
  userNotes?: string;
  docUrls?: string[];
};

type SuggestedTest = {
  name: string;
  priority: "high" | "medium" | "low";
  checked: boolean;
};

type SuggestedSection = {
  name: string;
  checked: boolean;
  tests: SuggestedTest[];
};

type SuggestedScope = {
  name: string;
  checked: boolean;
  sections: SuggestedSection[];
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

function CheckboxIcon({ checked }: { checked: boolean }) {
  if (checked) return <CheckSquare className="h-4 w-4 text-primary" />;
  return <Square className="h-4 w-4 text-muted-foreground" />;
}

function BlockRunDropdown({ blockId, onRun, disabled }: { blockId: string; onRun: (type: string, id: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => void; disabled?: boolean }) {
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
        className="flex items-center px-1.5 py-1.5 rounded-r-lg text-white/80 hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        style={{ background: "var(--gradient-accent)" }}
        onClick={() => setOpen(!open)}
        disabled={disabled}
      >
        <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-48 bg-popover border border-border rounded-lg shadow-lg z-20 py-1 text-xs">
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

export function BlockPage({
  blockId, tree, onSelectScope, onEditBlock, onDeleteBlock, onAddScope, onRun, onRefresh, runProgress, getScopeProgress, runSummaries, onClearSummary,
}: Props) {
  const [block, setBlock] = useState<{
    id: string;
    name: string;
    startUrl: string;
    authRequired: boolean;
    authStoragePath: string;
    scopes?: Array<{ id: string; testMode: string }>;
  } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [profile, setProfile] = useState<AppProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [contextExpanded, setContextExpanded] = useState(false);
  const [contextNotes, setContextNotes] = useState("");
  const [contextDocUrl, setContextDocUrl] = useState("");
  const [investigating, setInvestigating] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedScope[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [scaffolding, setScaffolding] = useState(false);
  const prevBlockProgressRef = useRef<RunProgress | null>(null);

  // Clear summary when a new run starts for this block
  useEffect(() => {
    const progress = runProgress?.[blockId] ?? null;
    const prev = prevBlockProgressRef.current;
    if (!prev?.active && progress?.active && runSummaries?.[blockId]) {
      onClearSummary?.(blockId);
    }
    prevBlockProgressRef.current = progress;
  }, [runProgress, blockId, runSummaries, onClearSummary]);

  useEffect(() => {
    fetch(`/api/blocks/${blockId}`).then((r) => r.json()).then(setBlock);
  }, [blockId]);

  // Fetch profile
  useEffect(() => {
    setProfileLoading(true);
    fetch(`/api/blocks/${blockId}/profile`)
      .then(async (r) => {
        if (r.status === 404) return null;
        if (!r.ok) return null;
        return r.json();
      })
      .then((data) => {
        setProfile(data);
        if (data?.description) setDescriptionDraft(data.description);
        if (data?.userNotes) setContextNotes(data.userNotes);
        setProfileLoading(false);
      })
      .catch(() => {
        setProfile(null);
        setProfileLoading(false);
      });
  }, [blockId]);

  const blockNode = tree.find((b) => b.id === blockId);
  const scopes = blockNode?.children || [];

  const handleInvestigate = useCallback(async () => {
    setInvestigating(true);
    try {
      const res = await fetch(`/api/blocks/${blockId}/investigate`, { method: "POST" });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setProfile(data.profile);
      if (data.profile?.description) setDescriptionDraft(data.profile.description);
      setProfileExpanded(true);
    } catch {
      // error state handled by profile status
    } finally {
      setInvestigating(false);
    }
  }, [blockId]);

  const handleSaveDescription = useCallback(async () => {
    setEditingDescription(false);
    try {
      await fetch(`/api/blocks/${blockId}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: descriptionDraft }),
      });
      setProfile((p) => p ? { ...p, description: descriptionDraft } : p);
    } catch {
      // silent
    }
  }, [blockId, descriptionDraft]);

  const handleSaveContext = useCallback(async () => {
    try {
      await fetch(`/api/blocks/${blockId}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userNotes: contextNotes.trim() || undefined,
          docUrls: contextDocUrl.trim() ? [contextDocUrl.trim()] : undefined,
        }),
      });
      setContextExpanded(false);
    } catch {
      // silent
    }
  }, [blockId, contextNotes, contextDocUrl]);

  const handleSuggestTests = useCallback(async () => {
    setSuggestionsLoading(true);
    setSuggestionsOpen(true);
    try {
      const res = await fetch(`/api/blocks/${blockId}/profile/suggest`, { method: "POST" });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      const mapped: SuggestedScope[] = (data.suggestions || []).map((s: any) => ({
        name: s.name,
        checked: true,
        sections: (s.sections || []).map((sec: any) => ({
          name: sec.name,
          checked: true,
          tests: (sec.tests || []).map((t: any) => ({
            name: t.name,
            priority: t.priority || "medium",
            checked: true,
          })),
        })),
      }));
      setSuggestions(mapped);
    } catch {
      setSuggestions([]);
    } finally {
      setSuggestionsLoading(false);
    }
  }, [blockId]);

  const toggleSuggestionScope = (si: number) => {
    setSuggestions((prev) => {
      const next = [...prev];
      const newChecked = !next[si].checked;
      next[si] = {
        ...next[si],
        checked: newChecked,
        sections: next[si].sections.map((sec) => ({
          ...sec,
          checked: newChecked,
          tests: sec.tests.map((t) => ({ ...t, checked: newChecked })),
        })),
      };
      return next;
    });
  };

  const toggleSuggestionTest = (si: number, secI: number, ti: number) => {
    setSuggestions((prev) => {
      const next = [...prev];
      const scope = { ...next[si] };
      const sections = [...scope.sections];
      const section = { ...sections[secI] };
      const tests = [...section.tests];
      tests[ti] = { ...tests[ti], checked: !tests[ti].checked };
      section.tests = tests;
      section.checked = tests.every((t) => t.checked);
      sections[secI] = section;
      scope.sections = sections;
      scope.checked = sections.every((s) => s.checked);
      next[si] = scope;
      return next;
    });
  };

  const selectedSuggestionCount = suggestions.reduce(
    (acc, s) => acc + s.sections.reduce((a, sec) => a + sec.tests.filter((t) => t.checked).length, 0),
    0
  );

  const handleScaffoldSuggestions = useCallback(async () => {
    setScaffolding(true);
    try {
      const scaffoldData = suggestions
        .filter((s) => s.checked || s.sections.some((sec) => sec.tests.some((t) => t.checked)))
        .map((s) => ({
          name: s.name,
          sections: s.sections
            .filter((sec) => sec.tests.some((t) => t.checked))
            .map((sec) => ({
              name: sec.name,
              tests: sec.tests.filter((t) => t.checked).map((t) => ({ name: t.name, priority: t.priority })),
            })),
        }));

      await fetch(`/api/blocks/${blockId}/scaffold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopes: scaffoldData }),
      });

      setSuggestionsOpen(false);
      setSuggestions([]);
      onRefresh();
    } catch {
      // silent
    } finally {
      setScaffolding(false);
    }
  }, [blockId, suggestions, onRefresh]);

  const priorityColors: Record<string, { bg: string; text: string; border: string }> = {
    high: { bg: "rgba(239,68,68,0.1)", text: "#ef4444", border: "rgba(239,68,68,0.3)" },
    medium: { bg: "rgba(234,179,8,0.1)", text: "#ca8a04", border: "rgba(234,179,8,0.3)" },
    low: { bg: "rgba(34,197,94,0.1)", text: "#16a34a", border: "rgba(34,197,94,0.3)" },
  };

  if (!block) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="gradient-spinner" />
      </div>
    );
  }

  const profileStatus = profile?.status;
  const isReady = profileStatus === "ready";
  const needsData = profileStatus === "needs_more_data" || profileStatus === "needs-more-data";
  const isFailed = profileStatus === "failed";

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Block header */}
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-md overflow-hidden"
            style={{ background: "var(--gradient-accent)", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.1), 0 4px 6px -1px rgba(0,0,0,0.1)" }}
          >
            <BlockIcon blockId={blockId} iconSize="w-7 h-7" fallbackSize="h-6 w-6" />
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
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {block.authRequired && (
                block.authStoragePath ? (
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: "var(--status-passed-bg)", color: "var(--status-passed-text)", border: "1px solid var(--status-passed-border)" }}>
                    <Shield className="h-3 w-3" /> Auth Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: "rgba(245,158,11,0.1)", color: "#d97706", border: "1px solid rgba(245,158,11,0.3)" }}>
                    <ShieldAlert className="h-3 w-3" /> Auth Required
                    <button onClick={onEditBlock} className="text-xs text-primary hover:underline ml-1">Configure Auth</button>
                  </span>
                )
              )}
            </div>
          </div>
          <div className="flex items-center shrink-0">
            <div className="flex items-center">
              <button
                onClick={() => onRun("block", blockId)}
                disabled={!!runProgress?.[blockId]?.active}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-l-lg text-white font-semibold hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: "var(--gradient-accent)" }}
              >
                {runProgress?.[blockId]?.active ? (
                  <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Running...</>
                ) : (
                  <><PlayCircle className="h-3.5 w-3.5" /> Run All</>
                )}
              </button>
              <BlockRunDropdown blockId={blockId} onRun={onRun} disabled={!!runProgress?.[blockId]?.active} />
            </div>
            <div className="w-3" />
            <div className="flex gap-2">
              <button
                onClick={onEditBlock}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
              >
                <Pencil className="h-3 w-3" /> Edit
              </button>
              <div className="relative">
              <button
                onClick={() => setExportOpen((v) => !v)}
                onBlur={() => setTimeout(() => setExportOpen(false), 150)}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
              >
                <FileDown className="h-3 w-3" /> Export <ChevronDown className="h-3 w-3" />
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-full mt-1 w-52 bg-popover border border-border rounded-lg shadow-lg z-50 py-1">
                  <a
                    href={`/api/blocks/${blockId}/report?format=html`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 text-xs hover:bg-accent transition-colors"
                  >
                    HTML Report
                  </a>
                  <a
                    href={`/api/blocks/${blockId}/report?format=json`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 text-xs hover:bg-accent transition-colors"
                  >
                    JSON Report
                  </a>
                  <div className="border-t border-border my-1" />
                  <a
                    href={`/api/blocks/${blockId}/security-report?format=json`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 text-xs hover:bg-accent transition-colors"
                  >
                    Security Report (JSON)
                  </a>
                  <a
                    href={`/api/blocks/${blockId}/security-report?format=csv`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 text-xs hover:bg-accent transition-colors"
                  >
                    Security Report (CSV)
                  </a>
                </div>
              )}
            </div>
            </div>
            <div className="w-px h-5 bg-border mx-2" />
            <button
              onClick={onDeleteBlock}
              className="p-1.5 rounded-lg hover:bg-accent text-destructive/60 hover:text-destructive transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Run Progress Banner */}
        {(() => {
          const progress = runProgress?.[blockId];
          if (!progress?.active) return null;
          return (
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 flex items-center gap-3">
              <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Running tests...</span>
                  <span className="text-muted-foreground">{progress.completed}/{progress.total}</span>
                </div>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${progress.total > 0 ? (progress.completed / progress.total) * 100 : 0}%`,
                      background: "var(--gradient-accent)",
                    }}
                  />
                </div>
                {progress.currentTestName && (
                  <p className="text-xs text-muted-foreground mt-1 truncate">{progress.currentTestName}</p>
                )}
              </div>
            </div>
          );
        })()}

        {/* AI Run Summary */}
        {runSummaries?.[blockId] && (
          <div className="p-3 bg-primary/5 border border-primary/10 rounded-lg space-y-3">
            <p className="text-sm text-foreground/80 leading-relaxed">{runSummaries[blockId].summary}</p>
            {runSummaries[blockId].actions?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Suggested Actions</h4>
                {runSummaries[blockId].actions.map((action, i) => (
                  <div key={i} className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs ${
                    action.fixed ? "bg-emerald-500/5 border-emerald-500/20" :
                    action.type === "manual" ? "bg-amber-500/5 border-amber-500/20" :
                    "bg-muted/50 border-border"
                  }`}>
                    {action.fixed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />}
                    {action.type === "manual" && !action.fixed && <ShieldAlert className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />}
                    {action.type === "info" && !action.fixed && <AlertCircle className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />}
                    <div>
                      <p className="font-medium">{action.label}</p>
                      <p className="text-muted-foreground mt-0.5">{action.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* App Profile Section */}
        {!profileLoading && (
          <div className="bg-card border border-border rounded-lg card-shadow overflow-hidden">
            {/* No profile — show investigate button */}
            {!profile && (
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Search className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium">App Profile</p>
                    <p className="text-xs text-muted-foreground">Investigate this app to get AI-suggested test structure.</p>
                  </div>
                </div>
                <button
                  onClick={handleInvestigate}
                  disabled={investigating}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition-all disabled:opacity-40"
                  style={{ background: "var(--gradient-accent)" }}
                >
                  {investigating ? (
                    <><Loader2 className="h-3 w-3 animate-spin" /> Investigating...</>
                  ) : (
                    <><Search className="h-3 w-3" /> Investigate</>
                  )}
                </button>
              </div>
            )}

            {/* Profile failed */}
            {profile && isFailed && (
              <div className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <p className="text-sm font-medium text-destructive">Investigation Failed</p>
                </div>
                <p className="text-xs text-muted-foreground mb-3">Something went wrong during the investigation.</p>
                <button
                  onClick={handleInvestigate}
                  disabled={investigating}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
                >
                  {investigating ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  Retry
                </button>
              </div>
            )}

            {/* Profile needs more data */}
            {profile && needsData && (
              <div className="p-4 space-y-3">
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <p className="text-sm text-amber-600">
                    Limited app information. Add a description or documentation for better suggestions.
                  </p>
                </div>

                {/* Prominent context area */}
                <div className="space-y-2">
                  <label className="text-[11px] text-muted-foreground block">Description</label>
                  <textarea
                    value={descriptionDraft}
                    onChange={(e) => setDescriptionDraft(e.target.value)}
                    placeholder="Describe what this application does..."
                    className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[60px] resize-y"
                  />
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                      <Upload className="h-3.5 w-3.5" />
                      Upload docs
                      <input type="file" className="hidden" />
                    </label>
                    <div className="flex items-center gap-1.5 flex-1">
                      <Link2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <input
                        value={contextDocUrl}
                        onChange={(e) => setContextDocUrl(e.target.value)}
                        placeholder="Add doc URL"
                        className="flex-1 bg-input border border-border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveContext}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition-all"
                      style={{ background: "var(--gradient-accent)" }}
                    >
                      Save & Re-investigate
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Profile ready — collapsible card */}
            {profile && isReady && (
              <>
                <button
                  onClick={() => setProfileExpanded((v) => !v)}
                  className="w-full flex items-center justify-between p-4 hover:bg-accent/30 transition-colors text-left"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">App Profile</span>
                    <span className="text-xs text-muted-foreground">
                      {profile.features?.length || 0} features
                      {profile.flows?.length ? `, ${profile.flows.length} flows` : ""}
                    </span>
                  </div>
                  {profileExpanded
                    ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    : <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  }
                </button>

                {profileExpanded && (
                  <div className="px-4 pb-4 space-y-4 border-t border-border pt-3">
                    {/* Description */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] text-muted-foreground">Description</label>
                        {!editingDescription && (
                          <button onClick={() => setEditingDescription(true)} className="text-xs text-primary hover:underline">
                            Edit
                          </button>
                        )}
                      </div>
                      {editingDescription ? (
                        <div>
                          <textarea
                            value={descriptionDraft}
                            onChange={(e) => setDescriptionDraft(e.target.value)}
                            className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[60px] resize-y"
                            autoFocus
                          />
                          <div className="flex justify-end gap-2 mt-1">
                            <button onClick={() => setEditingDescription(false)} className="text-xs px-2 py-1 rounded bg-secondary hover:bg-accent">Cancel</button>
                            <button onClick={handleSaveDescription} className="text-xs px-2 py-1 rounded bg-primary text-primary-foreground hover:opacity-90">Save</button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-foreground/80">{profile.description || "No description."}</p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => setContextExpanded((v) => !v)}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
                      >
                        <MessageSquare className="h-3 w-3" /> Add Context
                      </button>
                      <button
                        onClick={handleInvestigate}
                        disabled={investigating}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
                      >
                        {investigating ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                        Re-investigate
                      </button>
                      <button
                        onClick={handleSuggestTests}
                        disabled={suggestionsLoading}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition-all disabled:opacity-40"
                        style={{ background: "var(--gradient-accent)" }}
                      >
                        {suggestionsLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lightbulb className="h-3 w-3" />}
                        Suggest Tests
                      </button>
                    </div>

                    {/* Context input area */}
                    {contextExpanded && (
                      <div className="space-y-2 p-3 bg-muted/30 border border-border rounded-lg">
                        <textarea
                          value={contextNotes}
                          onChange={(e) => setContextNotes(e.target.value)}
                          placeholder="Additional notes about the app..."
                          className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[60px] resize-y"
                        />
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                            <Upload className="h-3.5 w-3.5" />
                            Upload docs
                            <input type="file" className="hidden" />
                          </label>
                          <div className="flex items-center gap-1.5 flex-1">
                            <Link2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <input
                              value={contextDocUrl}
                              onChange={(e) => setContextDocUrl(e.target.value)}
                              placeholder="Add doc URL"
                              className="flex-1 bg-input border border-border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button onClick={handleSaveContext} className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90">
                            Save
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Suggestion picker */}
                    {suggestionsOpen && (
                      <div className="space-y-2 p-3 bg-muted/30 border border-border rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-medium">Suggested Test Structure</h4>
                          <button onClick={() => setSuggestionsOpen(false)} className="text-xs text-muted-foreground hover:text-foreground">
                            Close
                          </button>
                        </div>
                        {suggestionsLoading ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                          </div>
                        ) : suggestions.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-4 text-center">No suggestions available.</p>
                        ) : (
                          <>
                            <div className="space-y-1 max-h-64 overflow-y-auto">
                              {suggestions.map((scope, si) => (
                                <div key={si}>
                                  <button
                                    onClick={() => toggleSuggestionScope(si)}
                                    className="flex items-center gap-1.5 py-1 w-full text-left"
                                  >
                                    <CheckboxIcon checked={scope.checked} />
                                    <span className="text-sm font-medium">{scope.name}</span>
                                  </button>
                                  {scope.sections.map((sec, secI) =>
                                    sec.tests.map((test, ti) => (
                                      <div key={`${secI}-${ti}`} className="ml-6 flex items-center gap-1.5 py-0.5">
                                        <button onClick={() => toggleSuggestionTest(si, secI, ti)} className="shrink-0">
                                          <CheckboxIcon checked={test.checked} />
                                        </button>
                                        <span className="text-xs">{test.name}</span>
                                        <span
                                          className="text-[9px] px-1 py-0.5 rounded-full font-medium shrink-0"
                                          style={{
                                            backgroundColor: priorityColors[test.priority]?.bg,
                                            color: priorityColors[test.priority]?.text,
                                            border: `1px solid ${priorityColors[test.priority]?.border}`,
                                          }}
                                        >
                                          {test.priority}
                                        </span>
                                      </div>
                                    ))
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="flex justify-end pt-2">
                              <button
                                onClick={handleScaffoldSuggestions}
                                disabled={selectedSuggestionCount === 0 || scaffolding}
                                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition-all disabled:opacity-40"
                                style={{ background: "var(--gradient-accent)" }}
                              >
                                {scaffolding ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                                Create Selected ({selectedSuggestionCount})
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Security Overview — shown when block has security-mode scopes */}
        {block.scopes?.some((s: any) => s.testMode === "security") && (
          <SecurityOverview blockId={blockId} />
        )}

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
                    {(() => {
                      const sp = getScopeProgress?.(scope.id);
                      if (!sp?.active) return null;
                      return (
                        <div className="mt-2">
                          <div className="flex items-center gap-1.5 text-xs text-primary">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>{sp.completed}/{sp.total}</span>
                            {sp.currentTestName && <span className="text-muted-foreground truncate">&middot; {sp.currentTestName}</span>}
                          </div>
                          <div className="w-full h-1 bg-muted rounded-full overflow-hidden mt-1">
                            <div className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${sp.total > 0 ? (sp.completed / sp.total) * 100 : 0}%`, background: "var(--gradient-accent)" }} />
                          </div>
                        </div>
                      );
                    })()}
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
