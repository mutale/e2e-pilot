"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Play,
  PlayCircle,
  Eye,
  Save,
  Trash2,
  Sparkles,
  Loader2,
  Check,
  X,
  Clock,
  History,
  Pencil,
  XCircle,
  Image,
  Video,
  FileArchive,
  ShieldOff,
  Plus,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  ListOrdered,
  LayoutTemplate,
  ShieldAlert,
  MessageSquare,
} from "lucide-react";
import { BridgeTemplates } from "@/components/bridge-templates";
import { SecurityTemplates } from "@/components/security-templates";
import { FrameSelector } from "@/components/frame-selector";
import { AnalysisPanel } from "@/components/evidence/analysis-panel";
import { SelectorFixPanel } from "@/components/evidence/selector-fix-panel";
import { ScreenshotGallery } from "@/components/evidence/screenshot-gallery";
import { VideoPlayer } from "@/components/evidence/video-player";
import { RunComparison } from "@/components/evidence/run-comparison";
import { DebugChat } from "@/components/debug-chat";

const OWASP_CATEGORIES = [
  { value: "", label: "Select OWASP category..." },
  { value: "A01", label: "A01 - Broken Access Control" },
  { value: "A02", label: "A02 - Cryptographic Failures" },
  { value: "A03", label: "A03 - Injection" },
  { value: "A04", label: "A04 - Insecure Design" },
  { value: "A05", label: "A05 - Security Misconfiguration" },
  { value: "A06", label: "A06 - Vulnerable Components" },
  { value: "A07", label: "A07 - Auth Failures" },
  { value: "A08", label: "A08 - Data Integrity Failures" },
  { value: "A09", label: "A09 - Logging Failures" },
  { value: "A10", label: "A10 - SSRF" },
];

type Props = {
  testCaseId: string;
  onRun: (targetType: string, targetId: string, headed?: boolean, skipAuth?: boolean, runMode?: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

type Step = {
  id: string;
  testCaseId: string;
  name: string;
  description: string;
  generatedCode: string;
  codeStatus: string;
  order: number;
};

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

function CodeStatusBadge({ status }: { status: string }) {
  const isReady = status === "ready";
  const isGenerating = status === "generating";
  return (
    <span
      className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full border"
      style={
        isReady
          ? {
              backgroundColor: "var(--status-passed-bg)",
              borderColor: "var(--status-passed-border)",
              color: "var(--status-passed-text)",
            }
          : isGenerating
            ? {
                backgroundColor: "rgba(59,130,246,0.1)",
                borderColor: "rgba(59,130,246,0.3)",
                color: "var(--status-running)",
              }
            : {
                backgroundColor: "var(--status-pending-bg)",
                borderColor: "var(--status-pending-border)",
                color: "var(--status-pending-text)",
              }
      }
    >
      {isGenerating && <Loader2 className="h-2.5 w-2.5 animate-spin mr-0.5" />}
      {isReady ? "Ready" : isGenerating ? "Generating" : "No code"}
    </span>
  );
}

type Artifact = {
  id: string;
  runId: string;
  type: "screenshot" | "video" | "trace";
  filePath: string;
  label: string;
};

function ArtifactPanel({ runId }: { runId: string }) {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded) return;
    fetch(`/api/runs/${runId}/artifacts`)
      .then((r) => r.json())
      .then((data) => {
        setArtifacts(data);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [runId, loaded]);

  if (!loaded) return <div className="text-xs text-muted-foreground py-1">Loading artifacts...</div>;
  if (artifacts.length === 0) return null;

  const screenshots = artifacts.filter((a) => a.type === "screenshot");
  const videos = artifacts.filter((a) => a.type === "video");
  const traces = artifacts.filter((a) => a.type === "trace");

  return (
    <div className="mt-2 space-y-2">
      {screenshots.length > 0 && (
        <ScreenshotGallery artifacts={screenshots} />
      )}

      {videos.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
            <Video className="h-3 w-3" /> Videos
          </div>
          {videos.map((a) => (
            <VideoPlayer
              key={a.id}
              src={`/api/runs/${a.runId}/artifacts/${a.id}/file`}
              label={a.label}
            />
          ))}
        </div>
      )}

      {traces.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
            <FileArchive className="h-3 w-3" /> Traces
          </div>
          {traces.map((a) => (
            <a
              key={a.id}
              href={`/api/runs/${a.runId}/artifacts/${a.id}/file`}
              download={a.label}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors border border-border"
            >
              <FileArchive className="h-3.5 w-3.5" />
              {a.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

type TestCase = {
  id: string;
  name: string;
  freeText: string;
  generatedCode: string;
  codeStatus: string;
  testTarget: string;
  owaspCategory: string;
  frameIndex: number;
  status?: string;
  runs?: Array<{
    id: string;
    status: string;
    errorMessage: string;
    log: string;
    startedAt: string;
    finishedAt?: string;
  }>;
  steps?: Step[];
  section?: {
    scope: {
      testMode: string;
      useBridge: boolean;
      block: {
        startUrl: string;
      };
    };
  };
};

export function TestDetail({ testCaseId, onRun, onDelete, onRefresh }: Props) {
  const [tc, setTc] = useState<TestCase | null>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editableCode, setEditableCode] = useState("");
  const [editingCode, setEditingCode] = useState(false);
  const [openRuns, setOpenRuns] = useState<Set<string>>(new Set());
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSecurityTemplates, setShowSecurityTemplates] = useState(false);
  const [compareRuns, setCompareRuns] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const [showChat, setShowChat] = useState(false);

  // Steps state
  const [steps, setSteps] = useState<Step[]>([]);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [stepsExpanded, setStepsExpanded] = useState(true);
  const [generatingStepId, setGeneratingStepId] = useState<string | null>(null);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [stepDescOpen, setStepDescOpen] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch(`/api/test-cases/${testCaseId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load test");
        return r.json();
      })
      .then((data) => {
        setTc(data);
        setEditableCode(data.generatedCode || "");
        setEditingCode(false);
        setSteps(data.steps || []);
        setSelectedStepId(null);
      })
      .catch(() => {
        // Could set an error state, but for now just log
      });
  }, [testCaseId]);

  const selectedStep = steps.find((s) => s.id === selectedStepId);

  if (!tc)
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="gradient-spinner mr-2" /> <span className="text-sm">Loading...</span>
      </div>
    );

  const hasReadySteps = steps.some((s) => s.codeStatus === "ready" && s.generatedCode);
  const canRun = tc.codeStatus === "ready" || hasReadySteps;

  const save = async () => {
    setSaving(true);
    try {
      const body: Record<string, string> = { name: tc.name, freeText: tc.freeText };
      if (editingCode) {
        body.generatedCode = editableCode;
        body.codeStatus = editableCode.trim() ? "ready" : "not_generated";
      }
      const res = await fetch(`/api/test-cases/${testCaseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Save failed");
      setEditingCode(false);
      onRefresh();
    } catch {
      // Could show an error toast
    } finally {
      setSaving(false);
    }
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

  // Step operations
  const addStep = async () => {
    try {
      const res = await fetch(`/api/test-cases/${testCaseId}/steps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "New Step" }),
      });
      if (!res.ok) throw new Error("Failed to add step");
      const step = await res.json();
      setSteps((prev) => [...prev, step]);
      setEditingStepId(step.id);
    } catch {
      // Could show an error toast
    }
  };

  const updateStep = async (stepId: string, data: Partial<Step>) => {
    try {
      const res = await fetch(`/api/test-cases/${testCaseId}/steps/${stepId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update step");
      setSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, ...data } : s)));
    } catch {
      // Could show an error toast
    }
  };

  const deleteStep = async (stepId: string) => {
    try {
      const res = await fetch(`/api/test-cases/${testCaseId}/steps/${stepId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete step");
      setSteps((prev) => prev.filter((s) => s.id !== stepId));
      if (selectedStepId === stepId) setSelectedStepId(null);
    } catch {
      // Could show an error toast
    }
  };

  const moveStep = async (stepId: string, direction: "up" | "down") => {
    const idx = steps.findIndex((s) => s.id === stepId);
    if (idx < 0) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= steps.length) return;

    const newSteps = [...steps];
    [newSteps[idx], newSteps[swapIdx]] = [newSteps[swapIdx], newSteps[idx]];
    const updated = newSteps.map((s, i) => ({ ...s, order: i }));
    setSteps(updated);

    await Promise.all([
      updateStep(updated[idx].id, { order: idx }),
      updateStep(updated[swapIdx].id, { order: swapIdx }),
    ]);
  };

  const generateStep = async (stepId: string) => {
    setGeneratingStepId(stepId);
    try {
      const res = await fetch("/api/generate/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stepId }),
      });
      const data = await res.json();
      if (data.code) {
        setSteps((prev) =>
          prev.map((s) => (s.id === stepId ? { ...s, generatedCode: data.code, codeStatus: "ready" } : s)),
        );
      } else if (data.error) {
        alert(`Step generation failed: ${data.error}`);
        setSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, codeStatus: "error" } : s)));
      }
    } catch (err) {
      alert(`Step generation failed: ${err}`);
      setSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, codeStatus: "error" } : s)));
    } finally {
      setGeneratingStepId(null);
    }
  };

  // Determine what code to show in right pane
  const showStepCode = selectedStep != null;
  const displayCodeLabel = showStepCode ? `Step: ${selectedStep!.name}` : "Generated Code";

  return (
    <div className="flex flex-col md:flex-row h-full min-h-0">
      {/* -- Left pane -- */}
      <div className="md:w-[40%] flex flex-col border-b border-border md:border-b-0 md:border-r md:border-border overflow-y-auto">
        <div className="p-5 space-y-4 flex flex-col flex-1">
          {/* Name + badges */}
          <div className="space-y-2">
            <input
              value={tc.name}
              onChange={(e) => setTc({ ...tc, name: e.target.value })}
              className="w-full bg-transparent border-none outline-none text-base font-semibold placeholder:text-muted-foreground focus:ring-0 p-0"
              placeholder="Test name"
            />
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={tc.status} />
              <span
                className="inline-flex items-center text-xs px-2 py-0.5 rounded-full border"
                style={
                  tc.codeStatus === "ready"
                    ? {
                        backgroundColor: "var(--status-passed-bg)",
                        borderColor: "var(--status-passed-border)",
                        color: "var(--status-passed-text)",
                      }
                    : {
                        backgroundColor: "var(--status-pending-bg)",
                        borderColor: "var(--status-pending-border)",
                        color: "var(--status-pending-text)",
                      }
                }
              >
                {tc.codeStatus === "ready" ? "Code ready" : "No code"}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-xs text-muted-foreground">Description</label>
            <textarea
              value={tc.freeText || ""}
              onChange={(e) => setTc({ ...tc, freeText: e.target.value })}
              placeholder="Click 'New Order', fill in customer name 'John', select product, verify total..."
              rows={4}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Test Target selector (security + bridge mode only) */}
          {tc.section?.scope?.testMode === "security" && tc.section?.scope?.useBridge && (
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Test Target</label>
              <div className="flex gap-2">
                {(["wrapper", "iframe", "both"] as const).map((target) => {
                  const isActive = (tc.testTarget || "both") === target;
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => {
                        const updated = { ...tc, testTarget: target };
                        setTc(updated);
                        fetch(`/api/test-cases/${testCaseId}`, {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ testTarget: target }),
                        });
                      }}
                      className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                        isActive
                          ? "border-transparent font-medium text-white"
                          : "border-border bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground"
                      }`}
                      style={isActive ? { backgroundColor: "rgba(239,68,68,0.9)" } : undefined}
                    >
                      {target.charAt(0).toUpperCase() + target.slice(1)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* OWASP Category selector (security mode only) */}
          {tc.section?.scope?.testMode === "security" && (
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground flex items-center gap-1">
                <ShieldAlert className="h-3 w-3" /> OWASP Category
              </label>
              <select
                value={tc.owaspCategory || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  const updated = { ...tc, owaspCategory: val };
                  setTc(updated);
                  fetch(`/api/test-cases/${testCaseId}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ owaspCategory: val }),
                  });
                }}
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {OWASP_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Frame selector (bridge mode only) */}
          {tc.section?.scope?.useBridge && tc.section?.scope?.block?.startUrl && (
            <FrameSelector
              url={tc.section.scope.block.startUrl}
              selectedFrame={tc.frameIndex || 0}
              onChange={(frameIndex) => {
                setTc({ ...tc, frameIndex });
                fetch(`/api/test-cases/${testCaseId}`, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ frameIndex }),
                });
              }}
            />
          )}

          {/* Steps section */}
          <div className="border-t border-border pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setStepsExpanded(!stepsExpanded)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium hover:text-foreground transition-colors"
              >
                <ListOrdered className="h-3.5 w-3.5" />
                Steps
                {steps.length > 0 && (
                  <span className="ml-1 text-[10px] bg-secondary px-1.5 py-0.5 rounded-full">
                    {steps.length}
                  </span>
                )}
                {stepsExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </button>
              <button
                onClick={addStep}
                className="flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
              >
                <Plus className="h-3 w-3" /> Add Step
              </button>
            </div>

            {stepsExpanded && (
              <div className="space-y-1">
                {steps.length === 0 ? (
                  <p className="text-xs text-muted-foreground/60 py-2">
                    No steps yet. Add steps to break your test into smaller, independently generated pieces.
                  </p>
                ) : (
                  steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className={`rounded-lg border transition-colors ${
                        selectedStepId === step.id
                          ? "border-ring bg-accent/50"
                          : "border-border hover:border-ring/50"
                      }`}
                    >
                      <div className="flex items-center gap-1 px-2 py-1.5">
                        {/* Reorder buttons */}
                        <div className="flex flex-col">
                          <button
                            onClick={() => moveStep(step.id, "up")}
                            disabled={idx === 0}
                            className="text-muted-foreground hover:text-foreground disabled:opacity-20 p-0 leading-none"
                            title="Move up"
                          >
                            <ChevronUp className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => moveStep(step.id, "down")}
                            disabled={idx === steps.length - 1}
                            className="text-muted-foreground hover:text-foreground disabled:opacity-20 p-0 leading-none"
                            title="Move down"
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>

                        {/* Step name */}
                        <button
                          onClick={() => setSelectedStepId(selectedStepId === step.id ? null : step.id)}
                          className="flex-1 text-left min-w-0"
                        >
                          {editingStepId === step.id ? (
                            <input
                              value={step.name}
                              onChange={(e) =>
                                setSteps((prev) =>
                                  prev.map((s) => (s.id === step.id ? { ...s, name: e.target.value } : s)),
                                )
                              }
                              onBlur={() => {
                                updateStep(step.id, { name: step.name });
                                setEditingStepId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  updateStep(step.id, { name: step.name });
                                  setEditingStepId(null);
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              autoFocus
                              className="w-full bg-transparent border-none outline-none text-xs font-medium p-0 focus:ring-0"
                            />
                          ) : (
                            <span className="text-xs font-medium truncate block">{step.name}</span>
                          )}
                        </button>

                        <CodeStatusBadge status={step.codeStatus} />

                        {/* Step actions */}
                        <button
                          onClick={() => setEditingStepId(step.id)}
                          className="p-0.5 text-muted-foreground hover:text-foreground transition-colors"
                          title="Rename"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => generateStep(step.id)}
                          disabled={generatingStepId === step.id}
                          className="p-0.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                          title="Generate code for this step"
                        >
                          {generatingStepId === step.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          onClick={() => deleteStep(step.id)}
                          className="p-0.5 text-destructive hover:text-destructive/80 transition-colors"
                          title="Delete step"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Step description toggle */}
                      <div className="px-2 pb-1.5">
                        <button
                          onClick={() =>
                            setStepDescOpen((prev) => {
                              const next = new Set(prev);
                              if (next.has(step.id)) next.delete(step.id);
                              else next.add(step.id);
                              return next;
                            })
                          }
                          className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {stepDescOpen.has(step.id) ? "Hide description" : "Description..."}
                        </button>
                        {stepDescOpen.has(step.id) && (
                          <textarea
                            value={step.description}
                            onChange={(e) =>
                              setSteps((prev) =>
                                prev.map((s) => (s.id === step.id ? { ...s, description: e.target.value } : s)),
                              )
                            }
                            onBlur={() => updateStep(step.id, { description: step.description })}
                            placeholder="Describe what this step does..."
                            rows={2}
                            className="mt-1 w-full bg-input border border-border rounded px-2 py-1 text-[11px] font-mono resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => onRun("test", testCaseId)}
              disabled={!canRun}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              <PlayCircle className="h-3.5 w-3.5" /> Run
            </button>
            <button
              onClick={() => onRun("test", testCaseId, true)}
              disabled={!canRun}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              <Eye className="h-3.5 w-3.5" /> Watch
            </button>
            <button
              onClick={() => onRun("test", testCaseId, false, true)}
              disabled={!canRun}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
              title="Run without authentication"
            >
              <ShieldOff className="h-3.5 w-3.5" /> Run (No Auth)
            </button>
            <button
              onClick={() => setShowTemplates(true)}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              <LayoutTemplate className="h-3.5 w-3.5" /> Template
            </button>
            {tc.section?.scope?.testMode === "security" && (
              <button
                onClick={() => setShowSecurityTemplates(true)}
                className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Security Template
              </button>
            )}
            <button
              onClick={generate}
              disabled={generating || !tc.freeText?.trim()}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {tc.generatedCode ? "Regenerate" : "Generate"}
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={() => setShowChat(true)}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Chat
            </button>
            <button
              onClick={onDelete}
              className="p-1.5 rounded-lg hover:bg-accent text-destructive transition-colors ml-auto"
              title="Delete test"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          {/* Run history -- pushed to bottom */}
          <div className="mt-auto pt-4 border-t border-border space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <History className="h-3.5 w-3.5" />
              Run History
              {compareRuns.length === 2 && (
                <button
                  onClick={() => setShowComparison(true)}
                  className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity ml-2"
                >
                  Compare
                </button>
              )}
              {compareRuns.length > 0 && compareRuns.length < 2 && (
                <span className="text-[10px] text-muted-foreground/60 ml-2">
                  Select 1 more to compare
                </span>
              )}
              {(tc.runs?.length ?? 0) > 0 && (
                <span className="ml-auto">{tc.runs!.length} run{tc.runs!.length !== 1 ? "s" : ""}</span>
              )}
            </div>
            {!tc.runs?.length ? (
              <p className="text-xs text-muted-foreground">No runs yet.</p>
            ) : (
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {tc.runs.map((run: any) => (
                  <details
                    key={run.id}
                    className="text-xs group"
                    onToggle={(e) => {
                      const open = (e.target as HTMLDetailsElement).open;
                      setOpenRuns((prev) => {
                        const next = new Set(prev);
                        if (open) next.add(run.id);
                        else next.delete(run.id);
                        return next;
                      });
                    }}
                  >
                    <summary className="flex items-center gap-2 cursor-pointer py-1.5 hover:text-foreground list-none">
                      <input
                        type="checkbox"
                        checked={compareRuns.includes(run.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCompareRuns((prev) => prev.length < 2 ? [...prev, run.id] : prev);
                          } else {
                            setCompareRuns((prev) => prev.filter((id) => id !== run.id));
                          }
                        }}
                        className="h-3 w-3 rounded border-border accent-primary"
                        onClick={(e) => e.stopPropagation()}
                        title="Select for comparison"
                      />
                      <StatusBadge status={run.status} />
                      <span className="flex items-center gap-1 text-muted-foreground ml-auto shrink-0">
                        <Clock className="h-3 w-3" />
                        {new Date(run.startedAt).toLocaleString()}
                      </span>
                    </summary>
                    {run.errorMessage && (
                      <div className="mt-1 bg-destructive/5 border border-destructive/10 rounded-lg p-2">
                        <p className="text-xs text-destructive font-mono">{run.errorMessage}</p>
                      </div>
                    )}
                    {run.log && (
                      <pre className="mt-1 bg-input rounded-lg p-2 font-mono overflow-auto max-h-36 whitespace-pre-wrap border border-border">
                        {run.log}
                      </pre>
                    )}
                    {openRuns.has(run.id) && <ArtifactPanel runId={run.id} />}
                    {(run.status === "failed" || run.status === "error") && openRuns.has(run.id) && (
                      <AnalysisPanel runId={run.id} />
                    )}
                    {(run.status === "failed" || run.status === "error") && openRuns.has(run.id) && (
                      <SelectorFixPanel
                        runId={run.id}
                        testCaseId={testCaseId}
                        onApplyFix={(fixedCode) => {
                          setTc({ ...tc, generatedCode: fixedCode, codeStatus: "ready" });
                          setEditableCode(fixedCode);
                          onRefresh();
                        }}
                      />
                    )}
                  </details>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* -- Right pane -- */}
      <div className="md:w-[60%] flex flex-col overflow-y-auto">
        <div className="p-5 space-y-4 flex flex-col flex-1">
          {/* Code header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{displayCodeLabel}</span>
              {showStepCode && (
                <button
                  onClick={() => setSelectedStepId(null)}
                  className="text-[11px] text-muted-foreground hover:text-foreground transition-colors underline"
                >
                  View test code
                </button>
              )}
            </div>
            {!showStepCode && tc.generatedCode && (
              <button
                onClick={() => setEditingCode(!editingCode)}
                className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-lg transition-colors bg-secondary text-muted-foreground hover:text-foreground"
              >
                {editingCode ? (
                  <>
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </>
                )}
              </button>
            )}
          </div>

          {/* Code content */}
          {showStepCode ? (
            selectedStep!.generatedCode ? (
              <pre className="flex-1 text-xs font-mono bg-input rounded-lg p-4 overflow-auto whitespace-pre-wrap leading-relaxed border border-border">
                {selectedStep!.generatedCode}
              </pre>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "var(--gradient-accent)", opacity: 0.15 }}
                >
                  <Sparkles className="h-7 w-7" style={{ color: "var(--primary)" }} />
                </div>
                <p className="text-sm text-muted-foreground font-medium">No code for this step yet</p>
                <p className="text-xs text-muted-foreground/60 max-w-[220px]">
                  Click the generate button on the step to create code.
                </p>
              </div>
            )
          ) : editingCode ? (
            <div className="space-y-3 flex-1 flex flex-col">
              <textarea
                value={editableCode}
                onChange={(e) => setEditableCode(e.target.value)}
                rows={18}
                className="flex-1 w-full bg-input border border-border rounded-lg px-3 py-2 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring leading-relaxed"
              />
              <button
                onClick={save}
                disabled={saving}
                className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50 self-start"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save Code"}
              </button>
            </div>
          ) : tc.generatedCode ? (
            <pre className="flex-1 text-xs font-mono bg-input rounded-lg p-4 overflow-auto whitespace-pre-wrap leading-relaxed border border-border">
              {tc.generatedCode}
            </pre>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center"
                style={{ background: "var(--gradient-accent)", opacity: 0.15 }}
              >
                <Sparkles className="h-7 w-7" style={{ color: "var(--primary)" }} />
              </div>
              <p className="text-sm text-muted-foreground font-medium">No code generated yet</p>
              <p className="text-xs text-muted-foreground/60 max-w-[220px]">
                Write a description and click &ldquo;Generate&rdquo; in the left panel.
              </p>
            </div>
          )}
        </div>
      </div>

      {showTemplates && (
        <BridgeTemplates
          onSelect={async (template) => {
            const newTc = {
              ...tc,
              freeText: template.freeText,
              generatedCode: template.generatedCode,
              codeStatus: "ready",
            };
            setTc(newTc);
            setEditableCode(template.generatedCode);
            setShowTemplates(false);
            // Auto-save
            await fetch(`/api/test-cases/${testCaseId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                freeText: template.freeText,
                generatedCode: template.generatedCode,
                codeStatus: "ready",
              }),
            });
            onRefresh();
          }}
          onClose={() => setShowTemplates(false)}
        />
      )}

      {showComparison && compareRuns.length === 2 && (
        <RunComparison
          runId1={compareRuns[0]}
          runId2={compareRuns[1]}
          onClose={() => setShowComparison(false)}
        />
      )}

      {showChat && (
        <DebugChat
          testCaseId={testCaseId}
          runId={tc.runs?.[0]?.id}
          onClose={() => setShowChat(false)}
        />
      )}

      {showSecurityTemplates && (
        <SecurityTemplates
          onSelect={async (template) => {
            const newTc = {
              ...tc,
              freeText: template.freeText,
              generatedCode: template.generatedCode,
              codeStatus: "ready",
              owaspCategory: template.owaspCategory,
            };
            setTc(newTc);
            setEditableCode(template.generatedCode);
            setShowSecurityTemplates(false);
            // Auto-save
            await fetch(`/api/test-cases/${testCaseId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                freeText: template.freeText,
                generatedCode: template.generatedCode,
                codeStatus: "ready",
                owaspCategory: template.owaspCategory,
              }),
            });
            onRefresh();
          }}
          onClose={() => setShowSecurityTemplates(false)}
        />
      )}
    </div>
  );
}
