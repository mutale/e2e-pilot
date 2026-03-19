"use client";

import { useState, useRef } from "react";
import {
  Loader2,
  Check,
  X,
  Image as ImageIcon,
  Layers,
  SlidersHorizontal,
  Star,
} from "lucide-react";

type ArtifactRef = {
  id: string;
  runId: string;
  label: string;
};

type Props = {
  artifact1: ArtifactRef;
  artifact2: ArtifactRef;
  testCaseId?: string;
};

type DiffResult = {
  diffPixels: number;
  totalPixels: number;
  diffPercentage: number;
  diffImagePath: string;
  dimensions: { width: number; height: number };
  match: boolean;
};

type Tab = "side-by-side" | "overlay" | "diff";

export function VisualDiff({ artifact1, artifact2, testCaseId }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("side-by-side");
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState(0.5);
  const [settingGolden, setSettingGolden] = useState(false);
  const diffFetched = useRef(false);

  const img1Src = `/api/runs/${artifact1.runId}/artifacts/${artifact1.id}/file`;
  const img2Src = `/api/runs/${artifact2.runId}/artifacts/${artifact2.id}/file`;

  const fetchDiff = async () => {
    if (diffFetched.current) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/runs/visual-diff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          artifactId1: artifact1.id,
          artifactId2: artifact2.id,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to compute diff");
      }
      const data = await res.json();
      setDiffResult(data);
      diffFetched.current = true;
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
    if (tab === "diff" && !diffFetched.current) {
      fetchDiff();
    }
  };

  const handleSetGolden = async (artifactId: string) => {
    if (!testCaseId) return;
    setSettingGolden(true);
    try {
      const res = await fetch(`/api/test-cases/${testCaseId}/golden`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artifactId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to set golden screenshot");
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setSettingGolden(false);
    }
  };

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    {
      key: "side-by-side",
      label: "Side by Side",
      icon: <Layers className="h-3 w-3" />,
    },
    {
      key: "overlay",
      label: "Overlay",
      icon: <SlidersHorizontal className="h-3 w-3" />,
    },
    {
      key: "diff",
      label: "Diff",
      icon: <ImageIcon className="h-3 w-3" />,
    },
  ];

  return (
    <div className="space-y-3 border border-border rounded-lg p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Visual Comparison
        </h3>
        {diffResult && (
          <span
            className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium"
            style={{
              backgroundColor: diffResult.match
                ? "var(--status-passed-bg)"
                : "var(--status-failed-bg)",
              borderColor: diffResult.match
                ? "var(--status-passed-border)"
                : "var(--status-failed-border)",
              color: diffResult.match
                ? "var(--status-passed-text)"
                : "var(--status-failed-text)",
            }}
          >
            {diffResult.match ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            {diffResult.match ? "Match" : `${diffResult.diffPercentage}% diff`}
          </span>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-border pb-px">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-t-md border border-b-0 transition-colors ${
              activeTab === tab.key
                ? "bg-background border-border text-foreground font-medium -mb-px"
                : "bg-transparent border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="text-sm text-destructive text-center py-2">
          {error}
        </div>
      )}

      {/* Side by Side */}
      {activeTab === "side-by-side" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                {artifact1.label || "Run 1"}
              </span>
              {testCaseId && (
                <button
                  onClick={() => handleSetGolden(artifact1.id)}
                  disabled={settingGolden}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  title="Set as golden screenshot"
                >
                  <Star className="h-3 w-3" />
                  Set Golden
                </button>
              )}
            </div>
            <img
              src={img1Src}
              alt={artifact1.label || "Run 1 screenshot"}
              className="rounded border border-border w-full object-contain"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                {artifact2.label || "Run 2"}
              </span>
              {testCaseId && (
                <button
                  onClick={() => handleSetGolden(artifact2.id)}
                  disabled={settingGolden}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  title="Set as golden screenshot"
                >
                  <Star className="h-3 w-3" />
                  Set Golden
                </button>
              )}
            </div>
            <img
              src={img2Src}
              alt={artifact2.label || "Run 2 screenshot"}
              className="rounded border border-border w-full object-contain"
            />
          </div>
        </div>
      )}

      {/* Overlay */}
      {activeTab === "overlay" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground">
              {artifact1.label || "Run 1"}
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={overlayOpacity}
              onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
              className="flex-1 h-1 accent-foreground"
            />
            <span className="text-[10px] text-muted-foreground">
              {artifact2.label || "Run 2"}
            </span>
          </div>
          <div className="relative rounded border border-border overflow-hidden">
            <img
              src={img1Src}
              alt={artifact1.label || "Run 1 screenshot"}
              className="w-full object-contain"
              style={{ opacity: 1 - overlayOpacity }}
            />
            <img
              src={img2Src}
              alt={artifact2.label || "Run 2 screenshot"}
              className="absolute inset-0 w-full object-contain"
              style={{ opacity: overlayOpacity }}
            />
          </div>
        </div>
      )}

      {/* Diff */}
      {activeTab === "diff" && (
        <div className="space-y-2">
          {loading && (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              <span className="text-sm">Computing visual diff...</span>
            </div>
          )}
          {diffResult && (
            <>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>
                  {diffResult.diffPixels.toLocaleString()} pixels changed
                </span>
                <span>{diffResult.diffPercentage}% different</span>
                <span>
                  {diffResult.dimensions.width}x{diffResult.dimensions.height}
                </span>
              </div>
              <img
                src={`/api/runs/visual-diff/image?path=${encodeURIComponent(diffResult.diffImagePath)}`}
                alt="Visual diff"
                className="rounded border border-border w-full object-contain"
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
