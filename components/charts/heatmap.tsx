"use client";

import React from "react";

type Item = {
  name: string;
  avgDuration: number;
};

type Props = {
  items: Item[];
};

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

export function Heatmap({ items }: Props) {
  if (items.length === 0) {
    return (
      <div className="text-xs text-muted-foreground py-4 text-center">
        No duration data yet
      </div>
    );
  }

  const maxDuration = Math.max(...items.map((i) => i.avgDuration));

  return (
    <div className="space-y-1.5">
      {items.map((item, i) => {
        const intensity = maxDuration > 0 ? item.avgDuration / maxDuration : 0;
        // Interpolate from light to dark orange/red
        const alpha = 0.15 + intensity * 0.65;
        return (
          <div key={i} className="flex items-center gap-2">
            <span
              className="text-xs truncate shrink-0 text-muted-foreground"
              style={{ width: "45%", maxWidth: 180 }}
              title={item.name}
            >
              {item.name}
            </span>
            <div className="flex-1 h-5 rounded overflow-hidden bg-muted relative">
              <div
                className="h-full rounded transition-all"
                style={{
                  width: `${Math.max(8, intensity * 100)}%`,
                  backgroundColor: `rgba(239, 68, 68, ${alpha})`,
                }}
              />
            </div>
            <span className="text-xs text-muted-foreground font-mono shrink-0 w-14 text-right">
              {formatDuration(item.avgDuration)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
