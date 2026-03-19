"use client";

import { useState } from "react";
import { Wrench, Loader2, Check, Copy, ArrowRight, AlertTriangle } from "lucide-react";

type Fix = {
  original: string;
  suggested: string;
  reason: string;
  confidence: string;
};

type Props = {
  runId: string;
  testCaseId: string;
  onApplyFix: (fixedCode: string) => void;
};

const confidenceColors: Record<string, { bg: string; border: string; text: string }> = {
  high: { bg: "rgba(34,197,94,0.1)", border: "rgba(34,197,94,0.3)", text: "#16a34a" },
  medium: { bg: "rgba(234,179,8,0.1)", border: "rgba(234,179,8,0.3)", text: "#ca8a04" },
  low: { bg: "rgba(249,115,22,0.1)", border: "rgba(249,115,22,0.3)", text: "#f97316" },
};

export function SelectorFixPanel({ runId, testCaseId, onApplyFix }: Props) {
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [fixedCode, setFixedCode] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [copied, setCopied] = useState(false);

  const analyze = async () => {
    setLoading(true);
    setError(null);
    setFixes([]);
    setFixedCode("");
    setApplied(false);
    try {
      const res = await fetch(`/api/runs/${runId}/fix-selectors`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Selector fix analysis failed");
      }
      const data = await res.json();
      setFixes(data.fixes || []);
      setFixedCode(data.fixedCode || "");
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const applyFixes = async () => {
    if (!fixedCode) return;
    try {
      const res = await fetch(`/api/test-cases/${testCaseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generatedCode: fixedCode, codeStatus: "ready" }),
      });
      if (!res.ok) throw new Error("Failed to update test case");
      setApplied(true);
      onApplyFix(fixedCode);
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const copyCode = async () => {
    if (!fixedCode) return;
    await navigator.clipboard.writeText(fixedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!fixes.length && !loading && !error) {
    return (
      <div className="mt-2">
        <button
          onClick={analyze}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors"
          style={{
            background: "linear-gradient(135deg, rgba(249,115,22,0.1), rgba(234,179,8,0.1))",
            border: "1px solid rgba(249,115,22,0.2)",
            color: "rgb(249,115,22)",
          }}
        >
          <Wrench className="h-3.5 w-3.5" />
          Fix Selectors
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground py-3">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Analyzing broken selectors...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/5 border border-destructive/10 rounded-lg p-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
        <button
          onClick={analyze}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground"
        >
          <Wrench className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (!fixes.length) return null;

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-border bg-card p-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold flex items-center gap-1.5">
          <Wrench className="h-3.5 w-3.5" />
          Selector Fixes ({fixes.length})
        </p>
        <div className="flex items-center gap-1.5">
          {fixedCode && (
            <>
              <button
                onClick={copyCode}
                className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy Fixed Code"}
              </button>
              <button
                onClick={applyFixes}
                disabled={applied}
                className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg transition-colors disabled:opacity-50"
                style={
                  applied
                    ? {
                        backgroundColor: "rgba(34,197,94,0.1)",
                        border: "1px solid rgba(34,197,94,0.3)",
                        color: "#16a34a",
                      }
                    : {
                        backgroundColor: "rgba(59,130,246,0.1)",
                        border: "1px solid rgba(59,130,246,0.3)",
                        color: "rgb(59,130,246)",
                      }
                }
              >
                {applied ? (
                  <>
                    <Check className="h-3 w-3" /> Applied
                  </>
                ) : (
                  <>
                    <Check className="h-3 w-3" /> Apply All Fixes
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Fix list */}
      <div className="space-y-1.5">
        {fixes.map((fix, i) => {
          const conf = confidenceColors[fix.confidence] || confidenceColors.medium;
          return (
            <div key={i} className="bg-input rounded-lg p-2 border border-border space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <code className="text-[11px] font-mono bg-destructive/10 text-destructive px-1.5 py-0.5 rounded truncate max-w-[40%]">
                    {fix.original}
                  </code>
                  <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <code className="text-[11px] font-mono bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded truncate max-w-[40%]">
                    {fix.suggested}
                  </code>
                </div>
                <span
                  className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full border font-medium shrink-0"
                  style={{ backgroundColor: conf.bg, borderColor: conf.border, color: conf.text }}
                >
                  {fix.confidence.charAt(0).toUpperCase() + fix.confidence.slice(1)}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{fix.reason}</p>
            </div>
          );
        })}
      </div>

      {/* Re-analyze */}
      <button
        onClick={analyze}
        className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
      >
        <Wrench className="h-3 w-3" />
        Re-analyze
      </button>
    </div>
  );
}
