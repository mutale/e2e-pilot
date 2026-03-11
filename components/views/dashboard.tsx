"use client";

import { Globe, Check, X, Circle, Play } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNode[];
  onSelect: (id: string, type: string) => void;
  onRun: (targetType: string, targetId: string) => void;
};

function countTests(node: TreeNode): { total: number; passed: number; failed: number } {
  if (node.type === "test") {
    return {
      total: 1,
      passed: node.status === "passed" ? 1 : 0,
      failed: node.status === "failed" || node.status === "error" ? 1 : 0,
    };
  }
  const counts = { total: 0, passed: 0, failed: 0 };
  node.children?.forEach((child) => {
    const c = countTests(child);
    counts.total += c.total;
    counts.passed += c.passed;
    counts.failed += c.failed;
  });
  return counts;
}

const StatusBadge = ({ status }: { status?: string }) => {
  const styles: Record<string, string> = {
    passed: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
    failed: "bg-red-500/15 text-red-400 border border-red-500/30",
    running: "bg-blue-500/15 text-blue-400 border border-blue-500/30",
  };
  const labels: Record<string, string> = { passed: "Passing", failed: "Failing", running: "Running" };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${styles[status || ""] || "bg-zinc-500/15 text-zinc-400 border border-zinc-500/30"}`}>
      {labels[status || ""] || "Idle"}
    </span>
  );
};

export function Dashboard({ tree, onSelect, onRun }: Props) {
  if (tree.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Globe className="h-12 w-12 text-zinc-600 mx-auto" />
          <h2 className="text-lg font-medium text-zinc-300">Welcome to E2E Pilot</h2>
          <p className="text-sm text-zinc-500 max-w-md">Create a test block to get started. A block represents a target website with its authentication and test hierarchy.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 overflow-auto">
      <h2 className="text-lg font-semibold mb-4">Dashboard</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tree.map((block) => {
          const counts = countTests(block);
          return (
            <div key={block.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 cursor-pointer hover:border-zinc-700 transition-colors" onClick={() => onSelect(block.id, "block")}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-400" />
                  <h3 className="font-medium text-sm">{block.name}</h3>
                </div>
                <StatusBadge status={block.status} />
              </div>
              <div className="flex gap-4 text-xs text-zinc-500 mb-3">
                <span className="flex items-center gap-1"><Check className="h-3 w-3 text-emerald-400" />{counts.passed}</span>
                <span className="flex items-center gap-1"><X className="h-3 w-3 text-red-400" />{counts.failed}</span>
                <span className="flex items-center gap-1"><Circle className="h-3 w-3 text-zinc-500" />{counts.total - counts.passed - counts.failed}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500">{counts.total} tests ({block.children?.length || 0} scopes)</span>
                <button className="flex items-center gap-1 text-xs px-2 py-1 rounded hover:bg-zinc-800" onClick={(e) => { e.stopPropagation(); onRun("block", block.id); }}>
                  <Play className="h-3 w-3" /> Run All
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
