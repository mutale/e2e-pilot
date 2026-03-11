"use client";

import { useState, useEffect } from "react";
import { Play, Save, Trash2, KeyRound } from "lucide-react";

type Props = {
  blockId: string;
  onRun: (targetType: string, targetId: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

export function BlockDetail({ blockId, onRun, onDelete, onRefresh }: Props) {
  const [block, setBlock] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/blocks/${blockId}`).then((r) => r.json()).then(setBlock);
  }, [blockId]);

  if (!block) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch(`/api/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: block.name, startUrl: block.startUrl, authRequired: block.authRequired, authStoragePath: block.authStoragePath, useBridge: block.useBridge, extensionPath: block.extensionPath }),
    });
    setSaving(false);
    onRefresh();
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Block: {block.name}</h2>
        <div className="flex gap-2">
          <button onClick={() => onRun("block", blockId)} className="flex items-center gap-1 text-sm px-3 py-1.5 border border-zinc-700 rounded-md hover:bg-zinc-800"><Play className="h-3.5 w-3.5" /> Run All</button>
          <button onClick={onDelete} className="p-1.5 rounded-md hover:bg-zinc-800 text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Name</label>
          <input value={block.name} onChange={(e) => setBlock({ ...block, name: e.target.value })} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Start URL</label>
          <input value={block.startUrl} onChange={(e) => setBlock({ ...block, startUrl: e.target.value })} placeholder="https://example.com" className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" id="authRequired" checked={block.authRequired} onChange={(e) => setBlock({ ...block, authRequired: e.target.checked })} className="rounded border-zinc-600" />
          <label htmlFor="authRequired" className="text-sm">Authentication required</label>
        </div>
        {block.authRequired && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Auth Storage Path</label>
            <div className="flex gap-2">
              <input value={block.authStoragePath} onChange={(e) => setBlock({ ...block, authStoragePath: e.target.value })} placeholder="auth/storage-state.json" className="flex-1 bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
              <button className="flex items-center gap-1 text-sm px-3 py-1.5 border border-zinc-700 rounded-md hover:bg-zinc-800"><KeyRound className="h-3.5 w-3.5" /> Setup Auth</button>
            </div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input type="checkbox" id="useBridge" checked={block.useBridge} onChange={(e) => setBlock({ ...block, useBridge: e.target.checked })} className="rounded border-zinc-600" />
          <label htmlFor="useBridge" className="text-sm">Use iframe bridge</label>
        </div>
        {block.useBridge && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Extension Path</label>
            <input value={block.extensionPath} onChange={(e) => setBlock({ ...block, extensionPath: e.target.value })} placeholder="../iframe-bridge-extension" className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
          </div>
        )}
        <button onClick={save} disabled={saving} className="flex items-center gap-1 text-sm px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
