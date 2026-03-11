"use client";

import { Plus, Settings, FlaskConical } from "lucide-react";
import { TreeNode } from "@/components/tree-node";
import type { TreeNode as TreeNodeType } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNodeType[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
  onAdd: (parentId: string, parentType: string) => void;
  onAddBlock: () => void;
  onOpenSettings: () => void;
};

export function Sidebar({ tree, loading, selectedId, onSelect, onAdd, onAddBlock, onOpenSettings }: Props) {
  return (
    <div className="w-72 border-r border-zinc-800 bg-zinc-950 flex flex-col h-screen">
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-blue-400" />
          <h1 className="font-semibold text-sm">E2E Pilot</h1>
        </div>
        <button onClick={onOpenSettings} className="p-1.5 rounded-md hover:bg-zinc-800">
          <Settings className="h-4 w-4 text-zinc-400" />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-2">
        {loading ? (
          <div className="text-zinc-500 text-sm p-4 text-center">Loading...</div>
        ) : tree.length === 0 ? (
          <div className="text-zinc-500 text-sm p-4 text-center">No test blocks yet. Create one to get started.</div>
        ) : (
          tree.map((node) => (
            <TreeNode key={node.id} node={node} depth={0} selectedId={selectedId} onSelect={onSelect} onAdd={onAdd} />
          ))
        )}
      </div>

      <div className="p-3 border-t border-zinc-800">
        <button onClick={onAddBlock} className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm border border-zinc-700 rounded-md hover:bg-zinc-800 transition-colors">
          <Plus className="h-3.5 w-3.5" /> New Block
        </button>
      </div>
    </div>
  );
}
