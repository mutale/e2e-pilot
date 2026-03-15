"use client";

import { useState, useEffect } from "react";
import {
  Play,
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
} from "lucide-react";

type Props = {
  testCaseId: string;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onDelete: () => void;
  onRefresh: () => void;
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

export function TestDetail({ testCaseId, onRun, onDelete, onRefresh }: Props) {
  const [tc, setTc] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editableCode, setEditableCode] = useState("");
  const [editingCode, setEditingCode] = useState(false);

  useEffect(() => {
    fetch(`/api/test-cases/${testCaseId}`)
      .then((r) => r.json())
      .then((data) => {
        setTc(data);
        setEditableCode(data.generatedCode || "");
        setEditingCode(false);
      });
  }, [testCaseId]);

  if (!tc)
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="gradient-spinner mr-2" /> <span className="text-sm">Loading...</span>
      </div>
    );

  const save = async () => {
    setSaving(true);
    const body: any = { name: tc.name, freeText: tc.freeText };
    if (editingCode) {
      body.generatedCode = editableCode;
      body.codeStatus = editableCode.trim() ? "ready" : "not_generated";
    }
    await fetch(`/api/test-cases/${testCaseId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    setEditingCode(false);
    onRefresh();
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

  return (
    <div className="flex flex-col md:flex-row h-full min-h-0">
      {/* ── Left pane ── */}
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
              {/* Code status badge */}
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
          <div className="flex-1 flex flex-col space-y-1.5">
            <label className="text-xs text-muted-foreground">Description</label>
            <textarea
              value={tc.freeText || ""}
              onChange={(e) => setTc({ ...tc, freeText: e.target.value })}
              placeholder="Click 'New Order', fill in customer name 'John', select product, verify total..."
              rows={6}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring flex-1"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => onRun("test", testCaseId)}
              disabled={tc.codeStatus !== "ready"}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" /> Run
            </button>
            <button
              onClick={() => onRun("test", testCaseId, true)}
              disabled={tc.codeStatus !== "ready"}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors disabled:opacity-40"
            >
              <Eye className="h-3.5 w-3.5" /> Watch
            </button>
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
              onClick={onDelete}
              className="p-1.5 rounded-lg hover:bg-accent text-destructive transition-colors ml-auto"
              title="Delete test"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          {/* Run history — pushed to bottom */}
          <div className="mt-auto pt-4 border-t border-border space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <History className="h-3.5 w-3.5" />
              Run History
              {tc.runs?.length > 0 && (
                <span className="ml-auto">{tc.runs.length} run{tc.runs.length !== 1 ? "s" : ""}</span>
              )}
            </div>
            {!tc.runs?.length ? (
              <p className="text-xs text-muted-foreground">No runs yet.</p>
            ) : (
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {tc.runs.map((run: any) => (
                  <details key={run.id} className="text-xs group">
                    <summary className="flex items-center gap-2 cursor-pointer py-1.5 hover:text-foreground list-none">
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
                  </details>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Right pane ── */}
      <div className="md:w-[60%] flex flex-col overflow-y-auto">
        <div className="p-5 space-y-4 flex flex-col flex-1">
          {/* Code header */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Generated Code</span>
            {tc.generatedCode && (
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
          {editingCode ? (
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
    </div>
  );
}
