"use client";

import { useState, useEffect, useCallback } from "react";

type Workspace = {
  id: string;
  name: string;
  slug: string;
  role: string;
  memberCount: number;
};

export function useWorkspace() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/workspaces");
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      setWorkspaces(data);
      // Auto-select first workspace if none selected
      if (!currentId && data.length > 0) {
        const saved = localStorage.getItem("e2e-pilot-workspace");
        const match = data.find((w: Workspace) => w.id === saved);
        setCurrentId(match ? match.id : data[0].id);
      }
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [currentId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const switchWorkspace = useCallback((id: string) => {
    setCurrentId(id);
    localStorage.setItem("e2e-pilot-workspace", id);
  }, []);

  const current = workspaces.find((w) => w.id === currentId) || null;

  return { workspaces, current, currentId, switchWorkspace, refresh, loading };
}
