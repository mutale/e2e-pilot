"use client";

import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, Download, FileText } from "lucide-react";
import { ScoreGauge } from "./score-gauge";
import { SeverityChart } from "./severity-chart";
import { FindingsTable } from "./findings-table";

type SecurityData = {
  score: number;
  totalFindings: number;
  bySeverity: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  byStatus: Record<string, number>;
  byOwasp: Record<string, { total: number; passed: number; failed: number }>;
  recentRuns: Array<{
    id: string;
    status: string;
    severity: string;
    testName: string;
    owaspCategory: string;
    remediationStatus: string;
    startedAt: string;
  }>;
};

type Props = {
  blockId: string;
};

export function SecurityOverview({ blockId }: Props) {
  const [data, setData] = useState<SecurityData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(() => {
    setLoading(true);
    fetch(`/api/blocks/${blockId}/security-score`)
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [blockId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpdateRemediation = async (runId: string, status: string) => {
    await fetch(`/api/runs/${runId}/remediation`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ remediationStatus: status }),
    });
    fetchData();
  };

  if (loading) {
    return (
      <div className="bg-card border border-border rounded-lg p-6 card-shadow">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Security Overview
          </h3>
        </div>
        <div className="flex items-center justify-center py-8">
          <div className="gradient-spinner" />
        </div>
      </div>
    );
  }

  if (!data || data.totalFindings === 0) {
    return (
      <div className="bg-card border border-border rounded-lg p-6 card-shadow">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Security Overview
          </h3>
        </div>
        <p className="text-sm text-muted-foreground">
          No security test runs found. Run security tests to see findings here.
        </p>
      </div>
    );
  }

  const findings = data.recentRuns.map((run) => ({
    id: run.id,
    testName: run.testName,
    owaspCategory: run.owaspCategory,
    severity: run.severity,
    status: run.status,
    remediationStatus: run.remediationStatus,
    lastRun: run.startedAt,
  }));

  return (
    <div className="bg-card border border-border rounded-lg p-6 card-shadow space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Security Overview
          </h3>
        </div>
        <div className="flex gap-1.5">
          <a
            href={`/api/blocks/${blockId}/security-report?format=json`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            <FileText className="h-3 w-3" /> JSON
          </a>
          <a
            href={`/api/blocks/${blockId}/security-report?format=csv`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            <Download className="h-3 w-3" /> CSV
          </a>
        </div>
      </div>

      {/* Score + Severity chart row */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
        <ScoreGauge score={data.score} size={120} label="Security Score" />
        <div className="flex-1">
          <SeverityChart data={data.bySeverity} />
        </div>
      </div>

      {/* Findings */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
          Recent Findings
        </h4>
        <FindingsTable
          findings={findings}
          onUpdateRemediation={handleUpdateRemediation}
        />
      </div>
    </div>
  );
}
