"use client";

import { useState, useEffect, useRef, useCallback } from "react";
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
  MoreVertical,
  Pencil,
  Trash2,
  ShieldAlert,
  Gauge,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Circle,
} from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";
import type { RunProgress } from "@/lib/hooks/use-run-progress";
import { BridgeWizard } from "@/components/bridge-wizard";
import { TestSuggestions } from "@/components/test-suggestions";

type Props = {
  scopeId: string;
  tree: TreeNode[];
  onSelectTest: (id: string) => void;
  onRun: (targetType: string, targetId: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => void;
  onRefresh: () => void;
  onAdd: (parentId: string, childType: string) => void;
  onDeleteScope?: () => void;
  runProgress?: Record<string, RunProgress>;
  getScopeProgress?: (scopeId: string) => RunProgress | null;
  getSectionProgress?: (sectionId: string) => RunProgress | null;
  activeTestIds?: Set<string>;
};

function StatusDot({ status }: { status?: string }) {
  if (status === "passed") return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
  if (status === "failed") return <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />;
  if (status === "running") return <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-pulse shrink-0" />;
  if (status === "error") return <AlertCircle className="w-3.5 h-3.5 text-orange-500 shrink-0" />;
  return <Circle className="w-3.5 h-3.5 text-muted-foreground shrink-0" />;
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

export function ScopeContent({ scopeId, tree, onSelectTest, onRun, onRefresh, onAdd, onDeleteScope, runProgress, getScopeProgress, getSectionProgress, activeTestIds }: Props) {
  const [scope, setScope] = useState<{
    id: string;
    name: string;
    testMode: string;
    navigationSteps: string;
    extensionPath: string;
    useBridge: boolean;
    blockId: string;
  } | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const uploadRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Bridge status
  const [bridgeStatus, setBridgeStatus] = useState<{ valid: boolean; error?: string } | null>(null);
  const [showBridgeWizard, setShowBridgeWizard] = useState(false);

  // Security consent state
  const [showConsentDialog, setShowConsentDialog] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentNotes, setConsentNotes] = useState("");
  const [pendingSecuritySwitch, setPendingSecuritySwitch] = useState(false);

  // Suggest tests state
  const [suggestSection, setSuggestSection] = useState<string | null>(null);
  const [blockUrl, setBlockUrl] = useState<string>("");

  // Section menu / rename state
  const [sectionMenuId, setSectionMenuId] = useState<string | null>(null);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionName, setEditingSectionName] = useState("");
  const sectionMenuRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Find scope node in tree (and its parent block)
  let scopeNode: TreeNode | undefined;
  let blockNode: TreeNode | undefined;
  for (const block of tree) {
    const found = block.children?.find((s) => s.id === scopeId);
    if (found) {
      scopeNode = found;
      blockNode = block;
      break;
    }
  }

  // Fetch editable scope data
  useEffect(() => {
    if (!scopeId) return;
    fetch(`/api/scopes/${scopeId}`)
      .then((r) => r.json())
      .then((data) => setScope(data));
  }, [scopeId]);

  // Fetch block URL for test suggestions
  useEffect(() => {
    if (!scope?.blockId) return;
    fetch(`/api/blocks/${scope.blockId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.startUrl) setBlockUrl(data.startUrl);
      })
      .catch(() => {});
  }, [scope?.blockId]);

  // Check bridge status when scope uses bridge
  const checkBridgeStatus = useCallback(() => {
    fetch("/api/bridge/status")
      .then((r) => r.json())
      .then((data) => setBridgeStatus(data))
      .catch(() => setBridgeStatus({ valid: false, error: "Failed to check bridge status" }));
  }, []);

  useEffect(() => {
    if (scope?.useBridge) {
      checkBridgeStatus();
    } else {
      setBridgeStatus(null);
    }
  }, [scope?.useBridge, checkBridgeStatus]);

  // Close section menu on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (sectionMenuRef.current && !sectionMenuRef.current.contains(e.target as Node)) {
        setSectionMenuId(null);
      }
    }
    if (sectionMenuId) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [sectionMenuId]);

  // Focus rename input when editing starts
  useEffect(() => {
    if (editingSectionId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingSectionId]);

  const startSectionRename = useCallback((section: TreeNode) => {
    setSectionMenuId(null);
    setEditingSectionId(section.id);
    setEditingSectionName(section.name);
  }, []);

  const commitSectionRename = useCallback(async () => {
    if (editingSectionId && editingSectionName.trim()) {
      await fetch(`/api/sections/${editingSectionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editingSectionName.trim() }),
      });
      onRefresh();
    }
    setEditingSectionId(null);
    setEditingSectionName("");
  }, [editingSectionId, editingSectionName, onRefresh]);

  const cancelSectionRename = useCallback(() => {
    setEditingSectionId(null);
    setEditingSectionName("");
  }, []);

  const handleTestModeSwitch = useCallback(async (newMode: string) => {
    if (newMode === "security" && blockNode) {
      // Check for existing consent
      try {
        const res = await fetch(`/api/blocks/${blockNode.id}/security-consent`);
        const consent = await res.json();
        if (consent && consent.id) {
          // Consent already exists, switch immediately
          setScope((prev) => prev ? { ...prev, testMode: newMode } : prev);
          return;
        }
      } catch {
        // If check fails, show dialog anyway
      }
      // No consent — show dialog
      setPendingSecuritySwitch(true);
      setConsentChecked(false);
      setConsentNotes("");
      setShowConsentDialog(true);
      return;
    }
    setScope((prev) => prev ? { ...prev, testMode: newMode } : prev);
  }, [blockNode]);

  const handleConsentConfirm = useCallback(async () => {
    if (!blockNode) return;
    try {
      await fetch(`/api/blocks/${blockNode.id}/security-consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consentText: consentNotes || "Authorized by user" }),
      });
    } catch {
      // proceed anyway
    }
    setShowConsentDialog(false);
    setPendingSecuritySwitch(false);
    setScope((prev) => prev ? { ...prev, testMode: "security" } : prev);
  }, [blockNode, consentNotes]);

  const handleConsentCancel = useCallback(() => {
    setShowConsentDialog(false);
    setPendingSecuritySwitch(false);
    setConsentChecked(false);
    setConsentNotes("");
  }, []);

  const handleDeleteSection = useCallback(async (sectionId: string) => {
    setSectionMenuId(null);
    if (!confirm("Delete this section and all its tests? This cannot be undone.")) return;
    await fetch(`/api/sections/${sectionId}`, { method: "DELETE" });
    onRefresh();
  }, [onRefresh]);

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
        testMode: scope.testMode,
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
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">{scopeNode.name}</h2>
              {scope?.testMode === "security" && (
                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                  style={{ backgroundColor: "rgba(239,68,68,0.1)", color: "rgb(239,68,68)", border: "1px solid rgba(239,68,68,0.2)" }}>
                  <ShieldAlert className="h-2.5 w-2.5" /> Security
                </span>
              )}
              {scope?.testMode === "performance" && (
                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                  style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "rgb(59,130,246)", border: "1px solid rgba(59,130,246,0.2)" }}>
                  <Gauge className="h-2.5 w-2.5" /> Performance
                </span>
              )}
            </div>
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
              onClick={() => onRun("scope", scopeId, false, false, scope?.testMode === "security" ? "security" : "functional")}
              disabled={!!getScopeProgress?.(scopeId)?.active || (!!blockNode && !!runProgress?.[blockNode.id]?.active)}
              className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg transition-opacity disabled:opacity-50 disabled:cursor-not-allowed ${
                scope?.testMode === "security"
                  ? "bg-violet-500/10 text-violet-600 border border-violet-500/20 hover:bg-violet-500/20"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              }`}
            >
              {getScopeProgress?.(scopeId)?.active || (blockNode && runProgress?.[blockNode.id]?.active) ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Running...</>
              ) : (
                <>
                  {scope?.testMode === "security" ? <ShieldAlert className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {scope?.testMode === "security" ? "Run Security" : "Run All"}
                </>
              )}
            </button>
            {onDeleteScope && (
              <button
                onClick={onDeleteScope}
                className="p-1.5 rounded-lg hover:bg-accent text-destructive/60 hover:text-destructive transition-colors"
                title="Delete scope"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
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
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground block">Test Mode</label>
              <div className="flex gap-2">
                {([
                  { value: "functional", label: "Functional", icon: FlaskConical, color: "primary" },
                  { value: "security", label: "Security", icon: ShieldAlert, color: "destructive" },
                  { value: "performance", label: "Performance", icon: Gauge, color: "blue" },
                ] as const).map((mode) => {
                  const isActive = (scope.testMode || "functional") === mode.value;
                  const activeStyles: Record<string, React.CSSProperties> = {
                    primary: { backgroundColor: "var(--primary)", color: "var(--primary-foreground)" },
                    destructive: { backgroundColor: "rgba(239,68,68,0.9)", color: "#fff" },
                    blue: { backgroundColor: "rgba(59,130,246,0.9)", color: "#fff" },
                  };
                  return (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => handleTestModeSwitch(mode.value)}
                      className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                        isActive ? "border-transparent font-medium" : "border-border bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground"
                      }`}
                      style={isActive ? activeStyles[mode.color] : undefined}
                    >
                      <mode.icon className="h-3.5 w-3.5" /> {mode.label}
                    </button>
                  );
                })}
              </div>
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

        {/* Bridge Warning Banner */}
        {scope?.useBridge && bridgeStatus && !bridgeStatus.valid && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">Bridge Extension Not Found</p>
              <p className="text-xs text-muted-foreground mt-0.5">{bridgeStatus.error}</p>
            </div>
            <button
              onClick={() => setShowBridgeWizard(true)}
              className="shrink-0 flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 transition-colors text-amber-500 font-medium"
            >
              Set Up Bridge
            </button>
          </div>
        )}

        {/* Bridge Wizard Modal */}
        {showBridgeWizard && (
          <BridgeWizard
            onClose={() => setShowBridgeWizard(false)}
            onComplete={() => {
              setShowBridgeWizard(false);
              checkBridgeStatus();
            }}
          />
        )}

        {/* Security Consent Dialog */}
        {showConsentDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
            <div className="bg-card border border-border rounded-xl shadow-2xl max-w-md w-full mx-4 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: "rgba(239,68,68,0.1)" }}>
                  <ShieldAlert className="h-5 w-5" style={{ color: "rgb(239,68,68)" }} />
                </div>
                <h3 className="text-base font-semibold">Security Testing Authorization</h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                I confirm that I have explicit authorization to perform security testing on this target. Unauthorized security testing may violate computer fraud laws.
              </p>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="rounded border-border mt-0.5"
                />
                <span className="text-sm">I have read and understood the above</span>
              </label>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Authorization notes (optional)</label>
                <textarea
                  value={consentNotes}
                  onChange={(e) => setConsentNotes(e.target.value)}
                  placeholder="e.g. Authorized by John Smith on 2024-01-15"
                  rows={2}
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={handleConsentCancel}
                  className="text-sm px-4 py-2 rounded-lg bg-secondary hover:bg-accent transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConsentConfirm}
                  disabled={!consentChecked}
                  className="text-sm px-4 py-2 rounded-lg text-white transition-opacity disabled:opacity-40"
                  style={{ backgroundColor: "rgba(239,68,68,0.9)" }}
                >
                  Confirm &amp; Enable Security Mode
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Scope Run Progress Banner */}
        {(() => {
          const scopeProgress = getScopeProgress?.(scopeId);
          if (!scopeProgress?.active) return null;
          return (
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 flex items-center gap-3">
              <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Running tests...</span>
                  <span className="text-muted-foreground text-xs">
                    {scopeProgress.completed}/{scopeProgress.total}
                    {scopeProgress.passed > 0 && ` \u00b7 ${scopeProgress.passed} passed`}
                    {scopeProgress.failed > 0 && ` \u00b7 ${scopeProgress.failed} failed`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${scopeProgress.total > 0 ? (scopeProgress.completed / scopeProgress.total) * 100 : 0}%`,
                      background: "var(--gradient-accent)",
                    }}
                  />
                </div>
                {scopeProgress.currentTestName && (
                  <p className="text-xs text-muted-foreground mt-1 truncate">Currently: {scopeProgress.currentTestName}</p>
                )}
              </div>
            </div>
          );
        })()}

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
              const isEditingSection = editingSectionId === section.id;
              const isSectionMenuOpen = sectionMenuId === section.id;

              return (
                <div key={section.id} className="space-y-1">
                  {/* Section header */}
                  <div className="flex items-center justify-between py-1.5 group/section">
                    <div className="flex items-center gap-2 min-w-0">
                      {isEditingSection ? (
                        <input
                          ref={renameInputRef}
                          value={editingSectionName}
                          onChange={(e) => setEditingSectionName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitSectionRename();
                            if (e.key === "Escape") cancelSectionRename();
                          }}
                          onBlur={commitSectionRename}
                          className="bg-input border border-border rounded px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wider focus:outline-none focus:ring-1 focus:ring-ring min-w-0 w-40"
                        />
                      ) : (
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                          {section.name}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground shrink-0">
                        ({tests.length} test{tests.length !== 1 ? "s" : ""})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {/* Section "..." menu */}
                      <div
                        className={`relative ${isSectionMenuOpen ? "" : "opacity-0 group-hover/section:opacity-100"} transition-opacity`}
                        ref={isSectionMenuOpen ? sectionMenuRef : undefined}
                      >
                        <button
                          className="p-1 rounded hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSectionMenuId(isSectionMenuOpen ? null : section.id);
                          }}
                          aria-label="Section options"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>

                        {isSectionMenuOpen && (
                          <div className="absolute right-0 top-7 z-20 w-44 bg-popover border border-border rounded-lg shadow-lg py-1 text-sm">
                            <button
                              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-secondary transition-colors text-left"
                              onClick={(e) => {
                                e.stopPropagation();
                                startSectionRename(section);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" /> Rename
                            </button>
                            <button
                              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-secondary transition-colors text-left text-destructive hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSection(section.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete Section
                            </button>
                          </div>
                        )}
                      </div>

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
                        onClick={() => setSuggestSection(section.id)}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                      >
                        <Sparkles className="h-3 w-3" /> Suggest
                      </button>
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

                  {/* Section progress indicator */}
                  {(() => {
                    const secProgress = getSectionProgress?.(section.id);
                    if (!secProgress?.active) return null;
                    return (
                      <div className="flex items-center gap-2 text-xs text-primary py-1 px-2">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>{secProgress.completed}/{secProgress.total} tests</span>
                        {secProgress.passed > 0 && <span className="text-emerald-500">{secProgress.passed} passed</span>}
                        {secProgress.failed > 0 && <span className="text-red-500">{secProgress.failed} failed</span>}
                      </div>
                    );
                  })()}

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
                          {activeTestIds?.has(test.id) ? (
                            <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin shrink-0" />
                          ) : (
                            <StatusDot status={test.status} />
                          )}
                          <span className="flex-1 text-sm truncate group-hover:text-foreground">
                            {test.name}
                          </span>
                          {activeTestIds?.has(test.id) ? (
                            <span className="text-xs text-blue-500 font-medium">Running...</span>
                          ) : (
                            <StatusBadge status={test.status} />
                          )}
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

      {/* Test Suggestions Modal */}
      {suggestSection && blockUrl && (
        <TestSuggestions
          url={blockUrl}
          sectionId={suggestSection}
          onAdd={async (tests) => {
            for (const test of tests) {
              await fetch("/api/test-cases", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sectionId: suggestSection, name: test.name, freeText: test.freeText }),
              });
            }
            onRefresh();
            setSuggestSection(null);
          }}
          onClose={() => setSuggestSection(null)}
        />
      )}
    </div>
  );
}
