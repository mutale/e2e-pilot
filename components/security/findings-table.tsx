"use client";

import { useState } from "react";
import { ChevronDown, ArrowUpDown } from "lucide-react";

type Finding = {
  id: string;
  testName: string;
  owaspCategory: string;
  severity: string;
  status: string;
  remediationStatus: string;
  lastRun: string;
};

type Props = {
  findings: Finding[];
  onUpdateRemediation: (runId: string, status: string) => void;
};

const SEVERITY_ORDER: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

const SEVERITY_STYLES: Record<string, { bg: string; text: string }> = {
  critical: { bg: "rgba(239,68,68,0.1)", text: "#ef4444" },
  high: { bg: "rgba(249,115,22,0.1)", text: "#f97316" },
  medium: { bg: "rgba(234,179,8,0.1)", text: "#d97706" },
  low: { bg: "rgba(59,130,246,0.1)", text: "#3b82f6" },
  info: { bg: "rgba(107,114,128,0.1)", text: "#6b7280" },
};

const REMEDIATION_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "in-progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "accepted-risk", label: "Accepted Risk" },
];

const FILTER_OPTIONS = ["All", "Critical", "High", "Medium", "Low", "Info"];

type SortKey = "severity" | "name" | "date";

export function FindingsTable({ findings, onUpdateRemediation }: Props) {
  const [filter, setFilter] = useState("All");
  const [sortKey, setSortKey] = useState<SortKey>("severity");
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const filtered =
    filter === "All"
      ? findings
      : findings.filter(
          (f) => f.severity.toLowerCase() === filter.toLowerCase()
        );

  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    if (sortKey === "severity") {
      cmp =
        (SEVERITY_ORDER[a.severity] ?? 5) - (SEVERITY_ORDER[b.severity] ?? 5);
    } else if (sortKey === "name") {
      cmp = a.testName.localeCompare(b.testName);
    } else {
      cmp =
        new Date(a.lastRun).getTime() - new Date(b.lastRun).getTime();
    }
    return sortAsc ? cmp : -cmp;
  });

  return (
    <div className="space-y-3">
      {/* Filter pills */}
      <div className="flex gap-1.5 flex-wrap">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt}
            onClick={() => setFilter(opt)}
            className={`text-xs px-3 py-1 rounded-full transition-colors ${
              filter === opt
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground hover:bg-accent"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-3 py-2 font-medium text-muted-foreground">
                <button
                  className="flex items-center gap-1 hover:text-foreground transition-colors"
                  onClick={() => handleSort("severity")}
                >
                  Severity
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="text-left px-3 py-2 font-medium text-muted-foreground">
                <button
                  className="flex items-center gap-1 hover:text-foreground transition-colors"
                  onClick={() => handleSort("name")}
                >
                  Test
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">
                OWASP
              </th>
              <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden md:table-cell">
                Status
              </th>
              <th className="text-left px-3 py-2 font-medium text-muted-foreground">
                Remediation
              </th>
              <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden lg:table-cell">
                <button
                  className="flex items-center gap-1 hover:text-foreground transition-colors"
                  onClick={() => handleSort("date")}
                >
                  Date
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center text-muted-foreground"
                >
                  No findings match the selected filter.
                </td>
              </tr>
            ) : (
              sorted.map((finding) => {
                const style = SEVERITY_STYLES[finding.severity] ?? SEVERITY_STYLES.info;
                return (
                  <tr
                    key={finding.id}
                    className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-3 py-2">
                      <span
                        className="inline-flex text-xs px-2 py-0.5 rounded-full font-medium capitalize"
                        style={{
                          backgroundColor: style.bg,
                          color: style.text,
                        }}
                      >
                        {finding.severity}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-medium truncate max-w-[200px]">
                      {finding.testName}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">
                      {finding.owaspCategory || "-"}
                    </td>
                    <td className="px-3 py-2 capitalize text-muted-foreground hidden md:table-cell">
                      {finding.status}
                    </td>
                    <td className="px-3 py-2">
                      <div className="relative">
                        <select
                          value={finding.remediationStatus || "open"}
                          onChange={(e) =>
                            onUpdateRemediation(finding.id, e.target.value)
                          }
                          className="appearance-none text-xs bg-secondary border border-border rounded-md pl-2 pr-6 py-1 cursor-pointer hover:bg-accent transition-colors focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          {REMEDIATION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 pointer-events-none text-muted-foreground" />
                      </div>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground hidden lg:table-cell">
                      {new Date(finding.lastRun).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
