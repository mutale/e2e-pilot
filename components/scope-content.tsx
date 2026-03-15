"use client";

import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  scopeId: string;
  tree: TreeNode[];
  onSelectTest: (id: string) => void;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onRefresh: () => void;
  onAdd: (parentId: string, childType: string) => void;
};

export function ScopeContent({ scopeId, tree, onSelectTest, onRun, onRefresh, onAdd }: Props) {
  // Find scope in tree
  let scope: TreeNode | undefined;
  for (const block of tree) {
    scope = block.children?.find((s) => s.id === scopeId);
    if (scope) break;
  }

  if (!scope) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Scope not found.
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center text-muted-foreground">
      <p className="text-sm">Scope: <strong>{scope.name}</strong> — full implementation coming in Task 6.</p>
    </div>
  );
}
