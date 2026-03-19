"use client";

type Props = {
  data: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
};

const SEVERITY_CONFIG = [
  { key: "critical" as const, label: "Critical", color: "#ef4444" },
  { key: "high" as const, label: "High", color: "#f97316" },
  { key: "medium" as const, label: "Medium", color: "#eab308" },
  { key: "low" as const, label: "Low", color: "#3b82f6" },
  { key: "info" as const, label: "Info", color: "#6b7280" },
];

export function SeverityChart({ data }: Props) {
  const total = Object.values(data).reduce((a, b) => a + b, 0);
  const size = 120;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Build segments for donut chart
  const segments: Array<{
    offset: number;
    length: number;
    color: string;
  }> = [];

  if (total > 0) {
    let accumulated = 0;
    for (const { key, color } of SEVERITY_CONFIG) {
      const value = data[key];
      if (value === 0) continue;
      const fraction = value / total;
      segments.push({
        offset: accumulated,
        length: fraction * circumference,
        color,
      });
      accumulated += fraction * circumference;
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {total === 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--border)"
              strokeWidth={strokeWidth}
            />
          ) : (
            segments.map((seg, i) => (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${seg.length} ${circumference - seg.length}`}
                strokeDashoffset={-seg.offset}
                className="transition-all duration-500"
              />
            ))
          )}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-semibold text-foreground">{total}</span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {SEVERITY_CONFIG.map(({ key, label, color }) => (
          <div key={key} className="flex items-center gap-2 text-xs">
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="text-muted-foreground">{label}</span>
            <span className="font-medium text-foreground">{data[key]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
