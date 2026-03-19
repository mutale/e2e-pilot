"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { TreeNode } from "./use-tree-data";

export type RunProgress = {
  active: boolean;
  total: number;
  completed: number;
  passed: number;
  failed: number;
  currentTestId: string | null;
  currentTestName: string | null;
};

export type RunSummaryData = {
  summary: string;
  passed: number;
  failed: number;
  total: number;
  actions: Array<{ type: string; label: string; detail: string; testId?: string; fixed?: boolean }>;
  autoFixCount: number;
  authStatus: string;
};

type TestLookup = { blockId: string; testName: string };

function buildTestLookup(tree: TreeNode[]): Map<string, TestLookup> {
  const map = new Map<string, TestLookup>();
  for (const block of tree) {
    for (const scope of block.children || []) {
      for (const section of scope.children || []) {
        for (const test of section.children || []) {
          map.set(test.id, { blockId: block.id, testName: test.name });
        }
      }
    }
  }
  return map;
}

export function useRunProgress(tree: TreeNode[]) {
  const [progressByBlock, setProgressByBlock] = useState<Record<string, RunProgress>>({});
  const [runToast, setRunToast] = useState<string | null>(null);
  const [runSummaries, setRunSummaries] = useState<Record<string, RunSummaryData>>({});
  const refreshRef = useRef<(() => void) | null>(null);
  const testLookupRef = useRef<Map<string, TestLookup>>(new Map());
  const [activeTestIds, setActiveTestIds] = useState<Set<string>>(new Set());

  useEffect(() => { testLookupRef.current = buildTestLookup(tree); }, [tree]);

  const setRefreshFn = useCallback((fn: () => void) => { refreshRef.current = fn; }, []);
  const clearRunSummary = useCallback((blockId: string) => {
    setRunSummaries((prev) => { const next = { ...prev }; delete next[blockId]; return next; });
  }, []);

  useEffect(() => {
    const eventSource = new EventSource("/api/runs/events");

    eventSource.onmessage = (e) => {
      refreshRef.current?.();
      try {
        const event = JSON.parse(e.data);
        if (event.type === "refresh") return;

        const testId = event.testCaseId || "";
        let blockId = event.blockId || "";
        let testName = "";

        if (testId) {
          const lookup = testLookupRef.current.get(testId);
          if (lookup) {
            if (!blockId) blockId = lookup.blockId;
            testName = lookup.testName;
          }
        }

        // Handle partial-run toast from runner
        if (event.type === "run-complete" && event.message?.startsWith("Running ")) {
          setRunToast(event.message);
          setTimeout(() => setRunToast(null), 6000);
          return;
        }

        if (event.type === "test-start" || event.type === "test-pass" || event.type === "test-fail" || event.type === "test-error") {
          if (!blockId) return;

          const isStart = event.type === "test-start";
          const isComplete = event.type !== "test-start";
          const isPassed = event.type === "test-pass";
          // Total from SSE event (computed by server from DB batch count)
          const eventTotal = event.total || 0;

          if (isStart) {
            setActiveTestIds((prev) => { const n = new Set(prev); n.add(testId); return n; });
          }
          if (isComplete) {
            setActiveTestIds((prev) => { const n = new Set(prev); n.delete(testId); return n; });
          }

          setProgressByBlock((prev) => {
            const existing = prev[blockId];

            const base: RunProgress = existing?.active ? existing : {
              active: true,
              total: eventTotal || 1,
              completed: 0,
              passed: 0,
              failed: 0,
              currentTestId: null,
              currentTestName: null,
            };

            // Use the max of current total and event total (total only grows, never shrinks)
            const bestTotal = Math.max(base.total, eventTotal);

            return {
              ...prev,
              [blockId]: {
                active: true,
                total: bestTotal,
                completed: isComplete ? base.completed + 1 : base.completed,
                passed: isPassed ? base.passed + 1 : base.passed,
                failed: (isComplete && !isPassed) ? base.failed + 1 : base.failed,
                currentTestId: isStart ? testId : isComplete ? null : base.currentTestId,
                currentTestName: isStart ? (testName || null) : isComplete ? null : base.currentTestName,
              },
            };
          });
        }

        if (event.type === "run-complete" && event.message === "All tests completed") {
          // Fetch AI summary
          setProgressByBlock((prev) => {
            for (const [bId, p] of Object.entries(prev)) {
              if (p.active) {
                fetch(`/api/blocks/${bId}/run-summary`, { method: "POST" })
                  .then((r) => r.json())
                  .then((data) => {
                    setRunSummaries((s) => ({ ...s, [bId]: data }));
                    if (data.summary) {
                      setRunToast(data.summary);
                      setTimeout(() => setRunToast(null), 8000);
                    }
                    refreshRef.current?.(); // Refresh tree for auth badge update
                  })
                  .catch(() => {
                    setRunToast("All tests completed.");
                    setTimeout(() => setRunToast(null), 3000);
                  });
                break;
              }
            }
            return prev;
          });

          setTimeout(() => {
            setProgressByBlock((prev) => {
              const next: Record<string, RunProgress> = {};
              for (const [id, p] of Object.entries(prev)) next[id] = { ...p, active: false };
              return next;
            });
            setActiveTestIds(new Set());
            setTimeout(() => setProgressByBlock({}), 5000);
          }, 1500);
        }

        if (event.type === "run-complete" && event.message?.startsWith("No tests ready")) {
          setRunToast(event.message);
          setTimeout(() => setRunToast(null), 4000);
        }
      } catch {}
    };

    eventSource.onerror = () => {};
    return () => eventSource.close();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getBlockProgress = useCallback((blockId: string): RunProgress | null => progressByBlock[blockId] || null, [progressByBlock]);
  const getScopeProgress = useCallback((): RunProgress | null => null, []);
  const getSectionProgress = useCallback((): RunProgress | null => null, []);

  return { progressByBlock, runToast, runSummaries, clearRunSummary, setRefreshFn, getBlockProgress, getScopeProgress, getSectionProgress, activeTestIds };
}
