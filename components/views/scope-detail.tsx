"use client";

import { useState, useEffect } from "react";
import { Play, Save, Trash2 } from "lucide-react";

type Props = {
  scopeId: string;
  onRun: (targetType: string, targetId: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

export function ScopeDetail({ scopeId, onRun, onDelete, onRefresh }: Props) {
  const [scope, setScope] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/scopes/${scopeId}`).then((r) => r.json()).then(setScope);
  }, [scopeId]);

  if (!scope) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch(`/api/scopes/${scopeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: scope.name, navigationSteps: scope.navigationSteps, extensionPath: scope.extensionPath, useBridge: scope.useBridge }),
    });
    setSaving(false);
    onRefresh();
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Scope: {scope.name}</h2>
        <div className="flex gap-2">
          <button onClick={() => onRun("scope", scopeId)} className="flex items-center gap-1 text-sm px-3 py-1.5 border border-zinc-700 rounded-md hover:bg-zinc-800"><Play className="h-3.5 w-3.5" /> Run All</button>
          <button onClick={onDelete} className="p-1.5 rounded-md hover:bg-zinc-800 text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Name</label>
          <input value={scope.name} onChange={(e) => setScope({ ...scope, name: e.target.value })} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Navigation Steps</label>
          <textarea value={scope.navigationSteps} onChange={(e) => setScope({ ...scope, navigationSteps: e.target.value })} placeholder="Select location 'Main Warehouse', open waffle menu, click 'Inventory'" rows={3} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
          <p className="text-xs text-zinc-500">Describe how to navigate from the start URL to this application.</p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Extension Path</label>
          <input value={scope.extensionPath} onChange={(e) => setScope({ ...scope, extensionPath: e.target.value })} placeholder="../iframe-bridge-extension" className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" id="useBridge" checked={scope.useBridge} onChange={(e) => setScope({ ...scope, useBridge: e.target.checked })} className="rounded border-zinc-600" />
          <label htmlFor="useBridge" className="text-sm">Use iframe bridge</label>
        </div>
        <button onClick={save} disabled={saving} className="flex items-center gap-1 text-sm px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
