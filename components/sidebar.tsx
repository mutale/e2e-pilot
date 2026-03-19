"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { ChevronDown, Plus, Edit2, Check, X, Circle, MoreVertical, Pencil, Trash2, Shield, ShieldAlert, Cable } from "lucide-react";
import type { TreeNode } from "@/lib/hooks/use-tree-data";

function BlockAvatar({ blockId, name, size = "w-8 h-8", iconSize = "w-5 h-5" }: { blockId: string; name: string; size?: string; iconSize?: string }) {
  const [useFallback, setUseFallback] = useState(false);
  return (
    <div
      className={`${size} rounded-lg flex items-center justify-center shrink-0 text-white text-sm font-bold shadow-sm overflow-hidden`}
      style={{ background: "var(--gradient-accent)" }}
    >
      {useFallback ? (
        name.charAt(0).toUpperCase()
      ) : (
        <img
          src={`/api/blocks/${blockId}/favicon`}
          alt=""
          className={iconSize}
          onError={() => setUseFallback(true)}
        />
      )}
    </div>
  );
}

type Props = {
  tree: TreeNode[];
  selectedBlockId: string | null;
  selectedScopeId: string | null;
  onSelectBlock: (id: string) => void;
  onSelectScope: (id: string) => void;
  onAddBlock: () => void;
  onAddScope: (blockId: string) => void;
  onEditBlock: () => void;
  onRenameScope: (scopeId: string, newName: string) => void;
  onDeleteScope: (scopeId: string) => void;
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
  onRenameScope,
  onDeleteScope,
}: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Scope menu / rename state
  const [scopeMenuId, setScopeMenuId] = useState<string | null>(null);
  const [editingScopeId, setEditingScopeId] = useState<string | null>(null);
  const [editingScopeName, setEditingScopeName] = useState("");
  const scopeMenuRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Auto-select first block if none selected
  useEffect(() => {
    if (!selectedBlockId && tree.length > 0) {
      onSelectBlock(tree[0].id);
    }
  }, [tree, selectedBlockId, onSelectBlock]);

  // Close block dropdown on outside click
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

  // Close scope menu on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (scopeMenuRef.current && !scopeMenuRef.current.contains(e.target as Node)) {
        setScopeMenuId(null);
      }
    }
    if (scopeMenuId) {
      document.addEventListener("mousedown", handleClick);
    }
    return () => document.removeEventListener("mousedown", handleClick);
  }, [scopeMenuId]);

  // Focus rename input when editing starts
  useEffect(() => {
    if (editingScopeId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingScopeId]);

  const startRename = useCallback((scope: TreeNode) => {
    setScopeMenuId(null);
    setEditingScopeId(scope.id);
    setEditingScopeName(scope.name);
  }, []);

  const commitRename = useCallback(() => {
    if (editingScopeId && editingScopeName.trim()) {
      onRenameScope(editingScopeId, editingScopeName.trim());
    }
    setEditingScopeId(null);
    setEditingScopeName("");
  }, [editingScopeId, editingScopeName, onRenameScope]);

  const cancelRename = useCallback(() => {
    setEditingScopeId(null);
    setEditingScopeName("");
  }, []);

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
          {/* Block favicon / letter icon */}
          {activeBlock ? (
            <BlockAvatar blockId={activeBlock.id} name={activeBlock.name} />
          ) : (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white text-sm font-bold shadow-sm"
              style={{ background: "var(--gradient-accent)" }}
            >
              ?
            </div>
          )}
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
                <BlockAvatar blockId={block.id} name={block.name} size="w-6 h-6" iconSize="w-4 h-4" />
                <span className="truncate flex-1">{block.name}</span>
                {block.authRequired && (
                  block.authStoragePath ? (
                    <Shield className="h-3 w-3 shrink-0" style={{ color: "var(--status-passed-text)" }} />
                  ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); onEditBlock(); }}
                      title="Auth not configured — click to set up"
                      className="shrink-0"
                    >
                      <ShieldAlert className="h-3 w-3 text-amber-500 hover:text-amber-400" />
                    </button>
                  )
                )}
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
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
              <Plus className="h-6 w-6 text-primary/50" />
            </div>
            <p className="text-xs text-muted-foreground">No scopes yet.</p>
            <p className="text-[11px] text-muted-foreground/60">Add a scope to organize your tests.</p>
          </div>
        ) : (
          <ul>
            {scopes.map((scope) => {
              const counts = countTests(scope);
              const isActive = scope.id === selectedScopeId;
              const isEditing = editingScopeId === scope.id;
              const isMenuOpen = scopeMenuId === scope.id;

              return (
                <li key={scope.id} className="group/scope relative">
                  <div
                    className={`flex items-center gap-2 px-2 py-2.5 text-sm transition-all relative border-l-[3px] ${
                      isActive
                        ? "bg-gradient-to-r from-primary/5 to-transparent text-foreground font-medium border-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/30 border-transparent"
                    }`}
                  >
                    {isEditing ? (
                      /* Inline rename input */
                      <input
                        ref={renameInputRef}
                        value={editingScopeName}
                        onChange={(e) => setEditingScopeName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename();
                          if (e.key === "Escape") cancelRename();
                        }}
                        onBlur={commitRename}
                        className="flex-1 bg-input border border-border rounded px-1.5 py-0.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring min-w-0"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <button
                        className="flex-1 flex items-center gap-2 text-left min-w-0"
                        onClick={() => onSelectScope(scope.id)}
                      >
                        <span className="flex-1 truncate">{scope.name}</span>
                        {scope.useBridge && <Cable className="h-3 w-3 text-primary/50 shrink-0" />}
                        {/* Tiny status counts */}
                        <span className="flex items-center gap-1.5 shrink-0 text-[11px] leading-none">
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
                    )}

                    {/* "..." menu button — visible on hover or when menu is open */}
                    {!isEditing && (
                      <div
                        className={`shrink-0 relative ${isMenuOpen ? "" : "opacity-0 group-hover/scope:opacity-100"} transition-opacity`}
                        ref={isMenuOpen ? scopeMenuRef : undefined}
                      >
                        <button
                          className="p-0.5 rounded hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                          onClick={(e) => {
                            e.stopPropagation();
                            setScopeMenuId(isMenuOpen ? null : scope.id);
                          }}
                          aria-label="Scope options"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 top-6 z-30 w-40 bg-popover border border-border rounded-lg shadow-lg py-1 text-sm">
                            <button
                              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-secondary transition-colors text-left"
                              onClick={(e) => {
                                e.stopPropagation();
                                startRename(scope);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" /> Rename
                            </button>
                            <button
                              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-secondary transition-colors text-left text-destructive hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                setScopeMenuId(null);
                                onDeleteScope(scope.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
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
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium text-primary-foreground transition-all hover:opacity-90 shadow-sm"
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
