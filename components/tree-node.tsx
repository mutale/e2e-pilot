"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown, Globe, AppWindow, Folder, FlaskConical, Plus, Loader2, Check, X, Circle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TreeNode as TreeNodeType } from "@/lib/hooks/use-tree-data";

const icons = {
  block: Globe,
  scope: AppWindow,
  section: Folder,
  test: FlaskConical,
};

const StatusIcon = ({ status }: { status?: string }) => {
  switch (status) {
    case "passed": return <Check className="h-3 w-3 text-emerald-400" />;
    case "failed": return <X className="h-3 w-3 text-red-400" />;
    case "running": return <Loader2 className="h-3 w-3 text-blue-400 animate-spin" />;
    case "error": return <AlertCircle className="h-3 w-3 text-orange-400" />;
    default: return <Circle className="h-3 w-3 text-zinc-500" />;
  }
};

type Props = {
  node: TreeNodeType;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string, type: string) => void;
  onAdd: (parentId: string, parentType: string) => void;
};

export function TreeNode({ node, depth, selectedId, onSelect, onAdd }: Props) {
  const [expanded, setExpanded] = useState(depth < 2);
  const Icon = icons[node.type];
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedId === node.id;
  const childType = node.type === "block" ? "scope" : node.type === "scope" ? "section" : "test";
  const canAddChildren = node.type !== "test";

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 px-2 py-1 cursor-pointer rounded-md text-sm hover:bg-zinc-800 group",
          isSelected && "bg-zinc-800 text-white"
        )}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => {
          onSelect(node.id, node.type);
          if (hasChildren || canAddChildren) setExpanded(!expanded);
        }}
      >
        {hasChildren || canAddChildren ? (
          expanded ? <ChevronDown className="h-3 w-3 shrink-0 text-zinc-500" /> : <ChevronRight className="h-3 w-3 shrink-0 text-zinc-500" />
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <StatusIcon status={node.status} />
        <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        <span className="truncate flex-1">{node.name}</span>
        {canAddChildren && (
          <button
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-zinc-700"
            onClick={(e) => { e.stopPropagation(); onAdd(node.id, childType); }}
          >
            <Plus className="h-3 w-3 text-zinc-400" />
          </button>
        )}
      </div>
      {expanded && node.children?.map((child) => (
        <TreeNode key={child.id} node={child} depth={depth + 1} selectedId={selectedId} onSelect={onSelect} onAdd={onAdd} />
      ))}
    </div>
  );
}
