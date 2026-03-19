"use client";

import { useState, useEffect, useRef } from "react";
import { Building2, Plus, Check, ChevronDown } from "lucide-react";

type Workspace = {
  id: string;
  name: string;
  slug: string;
  role: string;
  memberCount: number;
};

type Props = {
  currentWorkspaceId: string | null;
  onSwitch: (workspaceId: string) => void;
  onCreate: () => void;
  onHome?: () => void;
};

const roleBadgeStyles: Record<string, string> = {
  owner: "bg-amber-500/15 text-amber-600",
  admin: "bg-blue-500/15 text-blue-500",
  editor: "bg-emerald-500/15 text-emerald-500",
  viewer: "bg-gray-500/15 text-gray-500",
};

export function WorkspaceSwitcher({ currentWorkspaceId, onSwitch, onCreate, onHome }: Props) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/workspaces")
      .then((r) => (r.ok ? r.json() : []))
      .then(setWorkspaces)
      .catch(() => {});
  }, [currentWorkspaceId]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const current = workspaces.find((w) => w.id === currentWorkspaceId);

  if (workspaces.length === 0) return null;

  return (
    <div className="relative" ref={ref}>
      <div className="flex items-center rounded-lg hover:bg-accent transition-colors text-sm">
        <button
          onClick={() => { onHome?.(); }}
          className="flex items-center gap-2 px-2.5 py-1.5"
          title="Go to dashboard"
        >
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium truncate max-w-[140px]">
            {current?.name ?? "Select workspace"}
        </span>
        </button>
        <button
          onClick={() => setOpen((o) => !o)}
          className="px-1.5 py-1.5"
          title="Switch workspace"
        >
          <ChevronDown
            className={`h-3 w-3 text-muted-foreground transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 top-full mt-1 w-64 bg-popover border border-border rounded-lg shadow-lg z-50 overflow-hidden">
          <div className="py-1 max-h-64 overflow-y-auto">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-accent transition-colors text-left ${
                  ws.id === currentWorkspaceId
                    ? "text-foreground font-medium"
                    : "text-muted-foreground"
                }`}
                onClick={() => {
                  onSwitch(ws.id);
                  setOpen(false);
                }}
              >
                <div
                  className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 text-white text-xs font-bold"
                  style={{ background: "var(--gradient-accent)" }}
                >
                  {ws.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="truncate block">{ws.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {ws.memberCount} member{ws.memberCount !== 1 ? "s" : ""}
                  </span>
                </div>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize ${
                    roleBadgeStyles[ws.role] ?? roleBadgeStyles.viewer
                  }`}
                >
                  {ws.role}
                </span>
                {ws.id === currentWorkspaceId && (
                  <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                )}
              </button>
            ))}
          </div>

          <div className="border-t border-border">
            <button
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors text-left"
              onClick={() => {
                onCreate();
                setOpen(false);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Workspace
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
