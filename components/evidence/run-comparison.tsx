"use client";

import { useState, useEffect } from "react";
import {
  X,
  Loader2,
  Check,
  Clock,
  ArrowRight,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { VisualDiff } from "./visual-diff";

type Props = {
  runId1: string;
  runId2: string;
  onClose: () => void;
};

type RunData = {
  id: string;
  status: string;
  duration: number | null;
  startedAt: string;
  errorMessage: string;
  screenshots: Array<{ id: string; runId: string; label: string }>;
  testName: string;
};

type ComparisonData = {
  run1: RunData;
  run2: RunData;
  statusChanged: boolean;
  durationDelta: number | null;
};

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, React.CSSProperties> = {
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
  const s = styles[status] || {
    backgroundColor: "var(--status-pending-bg)",
    borderColor: "var(--status-pending-border)",
    color: "var(--status-pending-text)",
  };
  return (
    <span
      className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium"
      style={s}
    >
      {status === "passed" && <Check className="h-3 w-3" />}
      {status === "failed" && <X className="h-3 w-3" />}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function formatDuration(ms: number | null) {
  if (ms === null) return "N/A";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatDelta(ms: number | null) {
  if (ms === null) return null;
  const abs = Math.abs(ms);
  const formatted = abs < 1000 ? `${abs}ms` : `${(abs / 1000).toFixed(1)}s`;
  if (ms > 0) return `+${formatted} slower`;
  if (ms < 0) return `-${formatted} faster`;
  return "same";
}

export function RunComparison({ runId1, runId2, onClose }: Props) {
  const [data, setData] = useState<ComparisonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch("/api/runs/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId1, runId2 }),
    })
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load comparison");
        return r.json();
      })
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [runId1, runId2]);

  const statusChangeColor = () => {
    if (!data || !data.statusChanged) return undefined;
    if (data.run2.status === "passed") return "var(--status-passed-text)";
    if (data.run2.status === "failed") return "var(--status-failed-text)";
    return undefined;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">Run Comparison</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {loading && (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              <span className="text-sm">Loading comparison...</span>
            </div>
          )}

          {error && (
            <div className="text-sm text-destructive text-center py-8">
              {error}
            </div>
          )}

          {data && (
            <div className="space-y-5">
              {/* Status change banner */}
              {data.statusChanged && (
                <div
                  className="flex items-center justify-center gap-2 text-sm font-medium py-2 px-4 rounded-lg border"
                  style={{
                    color: statusChangeColor(),
                    borderColor: statusChangeColor(),
                    backgroundColor:
                      data.run2.status === "passed"
                        ? "var(--status-passed-bg)"
                        : data.run2.status === "failed"
                          ? "var(--status-failed-bg)"
                          : undefined,
                  }}
                >
                  Status changed: {data.run1.status}
                  <ArrowRight className="h-3.5 w-3.5" />
                  {data.run2.status}
                </div>
              )}

              {/* Side by side columns */}
              <div className="grid grid-cols-2 gap-4">
                {/* Run 1 (older) */}
                <div className="space-y-3">
                  <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                    Run 1 (older)
                  </div>
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={data.run1.status} />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(data.run1.startedAt).toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Duration: {formatDuration(data.run1.duration)}
                    </div>
                    {data.run1.errorMessage && (
                      <div className="bg-destructive/5 border border-destructive/10 rounded-lg p-2">
                        <p className="text-xs text-destructive font-mono break-all">
                          {data.run1.errorMessage}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Screenshots */}
                  {data.run1.screenshots.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                        Screenshots
                      </div>
                      <div className="space-y-1">
                        {data.run1.screenshots.map((s) => (
                          <img
                            key={s.id}
                            src={`/api/runs/${s.runId}/artifacts/${s.id}/file`}
                            alt={s.label}
                            className="rounded border border-border w-full object-contain"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Run 2 (newer) */}
                <div className="space-y-3">
                  <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                    Run 2 (newer)
                  </div>
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={data.run2.status} />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(data.run2.startedAt).toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Duration: {formatDuration(data.run2.duration)}
                      {data.durationDelta !== null && (
                        <span
                          className="ml-1.5 inline-flex items-center gap-0.5"
                          style={{
                            color:
                              data.durationDelta > 0
                                ? "var(--status-failed-text)"
                                : data.durationDelta < 0
                                  ? "var(--status-passed-text)"
                                  : undefined,
                          }}
                        >
                          {data.durationDelta > 0 ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : data.durationDelta < 0 ? (
                            <TrendingDown className="h-3 w-3" />
                          ) : null}
                          ({formatDelta(data.durationDelta)})
                        </span>
                      )}
                    </div>
                    {data.run2.errorMessage && (
                      <div className="bg-destructive/5 border border-destructive/10 rounded-lg p-2">
                        <p className="text-xs text-destructive font-mono break-all">
                          {data.run2.errorMessage}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Screenshots */}
                  {data.run2.screenshots.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                        Screenshots
                      </div>
                      <div className="space-y-1">
                        {data.run2.screenshots.map((s) => (
                          <img
                            key={s.id}
                            src={`/api/runs/${s.runId}/artifacts/${s.id}/file`}
                            alt={s.label}
                            className="rounded border border-border w-full object-contain"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Visual diff */}
              {data.run1.screenshots.length > 0 &&
                data.run2.screenshots.length > 0 && (
                  <VisualDiff
                    artifact1={data.run1.screenshots[0]}
                    artifact2={data.run2.screenshots[0]}
                  />
                )}

              {/* Error diff highlight */}
              {data.run1.errorMessage !== data.run2.errorMessage &&
                (data.run1.errorMessage || data.run2.errorMessage) && (
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground font-medium">
                      Error Message Diff
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div className="bg-destructive/5 border border-destructive/10 rounded p-2 break-all">
                        {data.run1.errorMessage || (
                          <span className="text-muted-foreground italic">
                            No error
                          </span>
                        )}
                      </div>
                      <div className="bg-destructive/5 border border-destructive/10 rounded p-2 break-all">
                        {data.run2.errorMessage || (
                          <span className="text-muted-foreground italic">
                            No error
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
