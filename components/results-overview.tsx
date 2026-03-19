"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, ChevronRight, Activity, AlertTriangle } from "lucide-react";
import { GaugeMeter } from "@/components/charts/gauge-meter";
import { DonutChart } from "@/components/charts/donut-chart";
import { TrendLine } from "@/components/charts/trend-line";
import { Heatmap } from "@/components/charts/heatmap";

type ResultsData = {
  passRate: number;
  passed: number;
  failed: number;
  error: number;
  pending: number;
  total: number;
  trend: Array<{ date: string; passRate: number; passed: number; failed: number; total: number }>;
  slowest: Array<{ id: string; name: string; avgDuration: number }>;
  flakyTests: Array<{ id: string; name: string; flakyCount: number }>;
};

export function ResultsOverview() {
  const [data, setData] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    fetch("/api/blocks/results")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-card border border-border rounded-lg p-4 card-shadow">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Activity className="h-4 w-4 animate-pulse" />
          Loading test health...
        </div>
      </div>
    );
  }

  if (!data || data.total === 0) {
    return null;
  }

  const donutSegments = [
    { label: "Passed", value: data.passed, color: "#22c55e" },
    { label: "Failed", value: data.failed, color: "#ef4444" },
    { label: "Error", value: data.error, color: "#f97316" },
    { label: "Pending", value: data.pending, color: "#94a3b8" },
  ];

  return (
    <div className="bg-card border border-border rounded-lg card-shadow overflow-hidden">
      {/* Header */}
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-secondary/50 transition-colors"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Test Health Overview</span>
          <span className="text-xs text-muted-foreground ml-1">
            {data.total} test{data.total !== 1 ? "s" : ""}
          </span>
        </div>
        {collapsed ? (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 space-y-4">
          {/* Row 1: Gauge + Donut + Trend */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Gauge */}
            <div className="flex items-center justify-center p-3 rounded-lg bg-secondary/30 border border-border/50">
              <GaugeMeter value={data.passRate} size={130} label="Pass Rate" />
            </div>

            {/* Donut */}
            <div className="flex items-center justify-center p-3 rounded-lg bg-secondary/30 border border-border/50">
              <DonutChart segments={donutSegments} size={130} />
            </div>

            {/* Trend */}
            <div className="p-3 rounded-lg bg-secondary/30 border border-border/50">
              <div className="text-xs font-medium text-muted-foreground mb-2">
                Pass Rate Trend (30 days)
              </div>
              <TrendLine data={data.trend} height={130} />
            </div>
          </div>

          {/* Row 2: Slowest + Flaky */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Slowest Tests */}
            <div className="p-3 rounded-lg bg-secondary/30 border border-border/50">
              <div className="text-xs font-medium text-muted-foreground mb-2">
                Slowest Tests
              </div>
              <Heatmap items={data.slowest} />
            </div>

            {/* Flaky Tests */}
            <div className="p-3 rounded-lg bg-secondary/30 border border-border/50">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
                <AlertTriangle className="h-3.5 w-3.5" />
                Flaky Tests
                {data.flakyTests.length > 0 && (
                  <span
                    className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                    style={{
                      backgroundColor: "rgba(245,158,11,0.15)",
                      color: "#d97706",
                    }}
                  >
                    {data.flakyTests.length} detected
                  </span>
                )}
              </div>
              {data.flakyTests.length === 0 ? (
                <div className="text-xs text-muted-foreground py-4 text-center">
                  No flaky tests detected
                </div>
              ) : (
                <div className="space-y-1.5">
                  {data.flakyTests.map((test) => (
                    <div
                      key={test.id}
                      className="flex items-center justify-between px-2 py-1.5 rounded bg-muted/50 text-xs"
                    >
                      <span className="truncate text-foreground" title={test.name}>
                        {test.name}
                      </span>
                      <span className="shrink-0 ml-2 text-muted-foreground">
                        {test.flakyCount} flips
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
