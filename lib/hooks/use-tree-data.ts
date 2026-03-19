"use client";

import { useState, useEffect, useCallback } from "react";

export type TreeNode = {
  id: string;
  type: "block" | "scope" | "section" | "test";
  name: string;
  status?: "passed" | "failed" | "running" | "error" | "not_generated" | "ready" | "idle";
  children?: TreeNode[];
  authRequired?: boolean;
  authStoragePath?: string;
  authExpiresAt?: string;
  useBridge?: boolean;
  testMode?: string;
};

export function useTreeData() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTree = useCallback(async () => {
    try {
      const res = await fetch("/api/blocks");
      const blocks = await res.json();
      const treeData: TreeNode[] = blocks.map((block: any) => ({
        id: block.id,
        type: "block" as const,
        name: block.name,
        status: getBlockStatus(block),
        authRequired: block.authRequired ?? false,
        authStoragePath: block.authStoragePath || "",
        authExpiresAt: block.authExpiresAt || "",
        children: block.scopes?.map((scope: any) => ({
          id: scope.id,
          type: "scope" as const,
          name: scope.name,
          status: getScopeStatus(scope),
          useBridge: scope.useBridge ?? false,
          testMode: scope.testMode ?? "functional",
          children: scope.sections?.map((section: any) => ({
            id: section.id,
            type: "section" as const,
            name: section.name,
            status: getSectionStatus(section),
            children: section.testCases?.map((tc: any) => ({
              id: tc.id,
              type: "test" as const,
              name: tc.name,
              status: getTestStatus(tc),
            })) || [],
          })) || [],
        })) || [],
      }));
      setTree(treeData);
    } catch (err) {
      console.error("Failed to fetch tree:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTree(); }, [fetchTree]);
  return { tree, loading, refresh: fetchTree };
}

function getTestStatus(tc: any): TreeNode["status"] {
  if (tc.codeStatus === "not_generated") return "not_generated";
  if (tc.codeStatus === "generating") return "running";
  if (tc.runs?.[0]?.status === "running") return "running";
  if (tc.runs?.[0]?.status === "passed") return "passed";
  if (tc.runs?.[0]?.status === "failed") return "failed";
  if (tc.runs?.[0]?.status === "error") return "error";
  return "ready";
}

function getSectionStatus(section: any): TreeNode["status"] {
  const statuses = section.testCases?.map((tc: any) => getTestStatus(tc)) || [];
  if (statuses.includes("running")) return "running";
  if (statuses.includes("failed") || statuses.includes("error")) return "failed";
  if (statuses.length > 0 && statuses.every((s: string) => s === "passed")) return "passed";
  return "idle";
}

function getScopeStatus(scope: any): TreeNode["status"] {
  const statuses = scope.sections?.map((s: any) => getSectionStatus(s)) || [];
  if (statuses.includes("running")) return "running";
  if (statuses.includes("failed")) return "failed";
  if (statuses.length > 0 && statuses.every((s: string) => s === "passed")) return "passed";
  return "idle";
}

function getBlockStatus(block: any): TreeNode["status"] {
  const statuses = block.scopes?.map((s: any) => getScopeStatus(s)) || [];
  if (statuses.includes("running")) return "running";
  if (statuses.includes("failed")) return "failed";
  if (statuses.length > 0 && statuses.every((s: string) => s === "passed")) return "passed";
  return "idle";
}
