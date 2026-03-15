"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Plus, Edit2, Check, X, Circle } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

type Props = {
  tree: TreeNode[];
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  onSelectBlock: (id: string) => void;
  onSelectScope: (id: string) => void;
  onAddBlock: () => void;
  onAddScope: (blockId: string) => void;
  onEditBlock: () => void;
};

function countTests(node: TreeNode): { passed: number; failed: number; pending: number } {
  if (node.type === "test") {
    return {
      passed: node.status === "passed" ? 1 : 0,
      failed: node.status === "failed" || node.status === "error" ? 1 : 0,
      pending: node.status !== "passed" && node.status !== "failed" && node.status !== "error" ? 1 : 0,
    };
  }
  const counts = { passed: 0, failed: 0, pending: 0 };
  node.children?.forEach((child) => {
    const c = countTests(child);
    counts.passed += c.passed;
    counts.failed += c.failed;
    counts.pending += c.pending;
  });
  return counts;
}

export function Sidebar({
  tree,
  selectedBlockId,
  selectedScopeId,
  onSelectBlock,
  onSelectScope,
  onAddBlock,
  onAddScope,
  onEditBlock,
}: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Auto-select first block if none selected
  useEffect(() => {
    if (!selectedBlockId && tree.length > 0) {
      onSelectBlock(tree[0].id);
    }
  }, [tree, selectedBlockId, onSelectBlock]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [dropdownOpen]);

  const activeBlock = tree.find((b) => b.id === selectedBlockId) ?? tree[0] ?? null;
  const scopes = activeBlock?.children ?? [];

  return (
    <aside className="w-60 md:w-60 w-full shrink-0 border-r border-border flex flex-col h-full overflow-hidden" style={{ backgroundColor: "var(--sidebar-bg)" }}>
      {/* Block dropdown */}
      <div className="p-3 border-b border-border" ref={dropdownRef}>
        <button
          className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-accent transition-all text-left"
          onClick={() => setDropdownOpen((o) => !o)}
        >
          {/* Gradient letter icon */}
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white text-sm font-bold shadow-sm"
            style={{ background: "var(--gradient-accent)" }}
          >
            {activeBlock ? activeBlock.name.charAt(0).toUpperCase() : "?"}
          </div>
          <span className="flex-1 text-sm font-medium truncate">
            {activeBlock ? activeBlock.name : "No blocks"}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted-foreground transition-transform shrink-0 ${
              dropdownOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dropdown menu */}
        {dropdownOpen && (
          <div className="mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden z-20 relative">
            {tree.map((block) => (
              <button
                key={block.id}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-left ${
                  block.id === activeBlock?.id ? "text-foreground font-medium" : "text-muted-foreground"
                }`}
                onClick={() => {
                  onSelectBlock(block.id);
                  setDropdownOpen(false);
                }}
              >
                <div
                  className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-white text-xs font-bold"
                  style={{ background: "var(--gradient-accent)" }}
                >
                  {block.name.charAt(0).toUpperCase()}
                </div>
                <span className="truncate flex-1">{block.name}</span>
                {block.id === activeBlock?.id && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
              </button>
            ))}

            <div className="border-t border-border">
              <button
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors text-left"
                onClick={() => {
                  onEditBlock();
                  setDropdownOpen(false);
                }}
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit Block
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors text-left"
                onClick={() => {
                  onAddBlock();
                  setDropdownOpen(false);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                New Block
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scope list */}
      <div className="flex-1 overflow-y-auto py-2">
        {scopes.length === 0 ? (
          <div className="px-4 py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
              <Plus className="h-5 w-5 text-primary/50" />
            </div>
            <p className="text-xs text-muted-foreground">No scopes yet.</p>
            <p className="text-[11px] text-muted-foreground/60">Add a scope to organize your tests.</p>
          </div>
        ) : (
          <ul>
            {scopes.map((scope) => {
              const counts = countTests(scope);
              const isActive = scope.id === selectedScopeId;
              return (
                <li key={scope.id}>
                  <button
                    className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm transition-all text-left relative ${
                      isActive
                        ? "bg-accent/50 text-foreground font-medium border-l-2 border-primary pl-[10px]"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/30 border-l-2 border-transparent pl-[10px]"
                    }`}
                    onClick={() => onSelectScope(scope.id)}
                  >
                    <span className="flex-1 truncate">{scope.name}</span>
                    {/* Tiny status counts */}
                    <span className="flex items-center gap-1.5 shrink-0 text-[10px] leading-none">
                      {counts.passed > 0 && (
                        <span className="flex items-center gap-0.5 text-emerald-500">
                          <Check className="h-2.5 w-2.5" />
                          {counts.passed}
                        </span>
                      )}
                      {counts.failed > 0 && (
                        <span className="flex items-center gap-0.5 text-red-500">
                          <X className="h-2.5 w-2.5" />
                          {counts.failed}
                        </span>
                      )}
                      {counts.pending > 0 && (
                        <span className="flex items-center gap-0.5 text-muted-foreground">
                          <Circle className="h-2 w-2" />
                          {counts.pending}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Add Scope button */}
      {activeBlock && (
        <div className="p-3 border-t border-border">
          <button
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-medium text-primary-foreground transition-all hover:opacity-90 shadow-sm"
            style={{ background: "var(--gradient-accent)" }}
            onClick={() => onAddScope(activeBlock.id)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Scope
          </button>
        </div>
      )}
    </aside>
  );
}
