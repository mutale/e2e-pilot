"use client";

import React from "react";

type Segment = {
  label: string;
  value: number;
  color: string;
};

type Props = {
  segments: Segment[];
  size?: number;
};

export function DonutChart({ segments, size = 120 }: Props) {
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  // Build segment arcs
  let accumulated = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((seg) => {
      const fraction = total > 0 ? seg.value / total : 0;
      const dashLength = fraction * circumference;
      const dashGap = circumference - dashLength;
      const rotation = (accumulated / total) * 360 - 90;
      accumulated += seg.value;
      return { ...seg, dashLength, dashGap, rotation };
    });

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Background ring */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={strokeWidth}
        />
        {/* Segments */}
        {arcs.map((arc, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={arc.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arc.dashLength} ${arc.dashGap}`}
            strokeLinecap="butt"
            transform={`rotate(${arc.rotation} ${cx} ${cy})`}
            style={{ transition: "stroke-dasharray 0.6s ease" }}
          />
        ))}
        {/* Center total */}
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-foreground"
          fill="currentColor"
          fontSize={size * 0.2}
          fontWeight="700"
        >
          {total}
        </text>
        <text
          x={cx}
          y={cy + size * 0.15}
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-muted-foreground"
          fill="currentColor"
          fontSize={size * 0.09}
        >
          total
        </text>
      </svg>
      {/* Legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center">
        {segments.map((seg, i) => (
          <div key={i} className="flex items-center gap-1.5 text-xs">
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: seg.color }}
            />
            <span className="text-muted-foreground">
              {seg.label}{" "}
              <span className="font-medium text-foreground">{seg.value}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
