"use client";

import { useState } from "react";
import { Loader2, Monitor, Search } from "lucide-react";

type FrameInfo = {
  index: number;
  src: string;
  id?: string;
  name?: string;
  width: number;
  height: number;
  visible: boolean;
};

type Props = {
  url: string;
  selectedFrame: number;
  onChange: (frameIndex: number) => void;
};

export function FrameSelector({ url, selectedFrame, onChange }: Props) {
  const [frames, setFrames] = useState<FrameInfo[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detect = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/bridge/frames", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        setFrames(data.frames);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const formatLabel = (frame: FrameInfo) => {
    let label = `Frame ${frame.index}`;
    if (frame.name) label += ` [${frame.name}]`;
    else if (frame.id) label += ` #${frame.id}`;
    label += ` — ${frame.src} (${frame.width}x${frame.height})`;
    return label;
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <label className="text-xs text-muted-foreground flex items-center gap-1">
          <Monitor className="h-3 w-3" />
          Target Frame
        </label>
        <button
          onClick={detect}
          disabled={loading}
          className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Search className="h-3 w-3" />
          )}
          Detect Frames
        </button>
      </div>

      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      {frames !== null && frames.length === 0 && (
        <p className="text-xs text-muted-foreground">No iframes detected on this page.</p>
      )}

      {frames !== null && frames.length > 0 && (
        <select
          value={selectedFrame}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full bg-input border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value={0}>Main page (no iframe)</option>
          {frames.map((frame) => (
            <option
              key={frame.index}
              value={frame.index}
              className={frame.visible ? "" : "text-muted-foreground"}
            >
              {formatLabel(frame)}
              {!frame.visible ? " (hidden)" : ""}
            </option>
          ))}
        </select>
      )}

      {frames === null && !loading && (
        <p className="text-[11px] text-muted-foreground/60">
          Click &ldquo;Detect Frames&rdquo; to scan for iframes at the target URL.
        </p>
      )}
    </div>
  );
}
