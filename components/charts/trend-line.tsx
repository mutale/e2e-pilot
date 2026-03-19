"use client";

import React from "react";

type DataPoint = {
  date: string;
  passRate: number;
};

type Props = {
  data: DataPoint[];
  height?: number;
};

export function TrendLine({ data, height = 140 }: Props) {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-muted-foreground"
        style={{ height }}
      >
        No trend data yet
      </div>
    );
  }

  const padding = { top: 16, right: 12, bottom: 32, left: 36 };
  const width = 400;
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Map data to points
  const points = data.map((d, i) => ({
    x: padding.left + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW),
    y: padding.top + chartH - (d.passRate / 100) * chartH,
    ...d,
  }));

  // SVG path for the line
  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  // Area path (fill below line)
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`;

  // Y axis ticks
  const yTicks = [0, 25, 50, 75, 100];

  // X axis labels — show a subset
  const maxLabels = 6;
  const labelInterval = Math.max(1, Math.ceil(data.length / maxLabels));

  const gradientId = "trendGrad";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      style={{ maxHeight: height }}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {yTicks.map((tick) => {
        const y = padding.top + chartH - (tick / 100) * chartH;
        return (
          <g key={tick}>
            <line
              x1={padding.left}
              y1={y}
              x2={padding.left + chartW}
              y2={y}
              stroke="var(--border)"
              strokeWidth={0.5}
            />
            <text
              x={padding.left - 6}
              y={y + 3}
              textAnchor="end"
              fill="currentColor"
              className="text-muted-foreground"
              fontSize={9}
            >
              {tick}%
            </text>
          </g>
        );
      })}

      {/* Area fill */}
      <path d={areaPath} fill={`url(#${gradientId})`} />

      {/* Line */}
      <path
        d={linePath}
        fill="none"
        stroke="#3b82f6"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Dots with tooltips */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3} fill="#3b82f6" stroke="var(--background)" strokeWidth={1.5}>
          <title>
            {p.date}: {p.passRate}%
          </title>
        </circle>
      ))}

      {/* X axis labels */}
      {points.map((p, i) => {
        if (i % labelInterval !== 0 && i !== data.length - 1) return null;
        const label = p.date.slice(5); // MM-DD
        return (
          <text
            key={i}
            x={p.x}
            y={padding.top + chartH + 16}
            textAnchor="middle"
            fill="currentColor"
            className="text-muted-foreground"
            fontSize={8}
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}
