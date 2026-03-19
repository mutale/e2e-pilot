"use client";

import { useState } from "react";
import {
  Sparkles,
  Loader2,
  MousePointer2,
  Clock,
  CheckCircle2,
  Wifi,
  Lock,
  Bug,
  Server,
  Copy,
  Check,
  AlertTriangle,
} from "lucide-react";

type Analysis = {
  summary: string;
  rootCause: string;
  suggestions: string[];
  codefix: string;
  severity: string;
  category: string;
};

type Props = {
  runId: string;
};

const categoryMeta: Record<string, { icon: typeof Bug; label: string }> = {
  selector: { icon: MousePointer2, label: "Selector" },
  timeout: { icon: Clock, label: "Timeout" },
  assertion: { icon: CheckCircle2, label: "Assertion" },
  network: { icon: Wifi, label: "Network" },
  auth: { icon: Lock, label: "Auth" },
  logic: { icon: Bug, label: "Logic" },
  environment: { icon: Server, label: "Environment" },
};

const severityColors: Record<string, { bg: string; border: string; text: string }> = {
  critical: { bg: "rgba(220,38,38,0.1)", border: "rgba(220,38,38,0.3)", text: "#dc2626" },
  high: { bg: "rgba(249,115,22,0.1)", border: "rgba(249,115,22,0.3)", text: "#f97316" },
  medium: { bg: "rgba(234,179,8,0.1)", border: "rgba(234,179,8,0.3)", text: "#ca8a04" },
  low: { bg: "rgba(34,197,94,0.1)", border: "rgba(34,197,94,0.3)", text: "#16a34a" },
};

export function AnalysisPanel({ runId }: Props) {
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const analyze = async () => {
    setLoading(true);
    setError(null);
    setAnalysis(null);
    try {
      const res = await fetch(`/api/runs/${runId}/analyze`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Analysis failed");
      }
      const data = await res.json();
      setAnalysis(data);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const copyCode = async () => {
    if (!analysis?.codefix) return;
    await navigator.clipboard.writeText(analysis.codefix);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!analysis && !loading && !error) {
    return (
      <div className="mt-2">
        <button
          onClick={analyze}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors"
          style={{
            background: "linear-gradient(135deg, rgba(139,92,246,0.1), rgba(59,130,246,0.1))",
            border: "1px solid rgba(139,92,246,0.2)",
            color: "rgb(139,92,246)",
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Analyze with AI
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground py-3">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Analyzing failure...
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
          <Sparkles className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (!analysis) return null;

  const catMeta = categoryMeta[analysis.category] || categoryMeta.logic;
  const CategoryIcon = catMeta.icon;
  const sevColor = severityColors[analysis.severity] || severityColors.medium;

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-border bg-card p-3">
      {/* Header with badges */}
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold leading-snug flex-1">{analysis.summary}</p>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border font-medium"
            style={{ backgroundColor: sevColor.bg, borderColor: sevColor.border, color: sevColor.text }}
          >
            {analysis.severity.charAt(0).toUpperCase() + analysis.severity.slice(1)}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border border-border bg-secondary text-muted-foreground font-medium">
            <CategoryIcon className="h-2.5 w-2.5" />
            {catMeta.label}
          </span>
        </div>
      </div>

      {/* Root cause */}
      <div className="bg-input rounded-lg p-2 border border-border">
        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide mb-1">Root Cause</p>
        <p className="text-xs leading-relaxed">{analysis.rootCause}</p>
      </div>

      {/* Suggestions */}
      {analysis.suggestions?.length > 0 && (
        <div>
          <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide mb-1">Suggestions</p>
          <ol className="space-y-1 list-decimal list-inside">
            {analysis.suggestions.map((suggestion, i) => (
              <li key={i} className="text-xs leading-relaxed">
                {suggestion}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Code fix */}
      {analysis.codefix && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Suggested Fix</p>
            <button
              onClick={copyCode}
              className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="text-[11px] font-mono bg-input rounded-lg p-2 overflow-auto max-h-48 whitespace-pre-wrap leading-relaxed border border-border">
            {analysis.codefix}
          </pre>
        </div>
      )}

      {/* Re-analyze */}
      <button
        onClick={analyze}
        className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
      >
        <Sparkles className="h-3 w-3" />
        Re-analyze
      </button>
    </div>
  );
}
