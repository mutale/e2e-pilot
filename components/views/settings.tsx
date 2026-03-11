"use client";

import { useState, useEffect } from "react";
import { Save, Settings as SettingsIcon } from "lucide-react";

type Props = {
  onClose: () => void;
};

export function SettingsView({ onClose }: Props) {
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings);
  }, []);

  if (!settings) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center gap-2">
        <SettingsIcon className="h-5 w-5 text-zinc-400" />
        <h2 className="text-lg font-semibold">Settings</h2>
      </div>

      {/* AI Provider */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-4">
        <h3 className="font-medium text-sm">AI Provider</h3>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Provider</label>
          <select value={settings.aiProvider} onChange={(e) => setSettings({ ...settings, aiProvider: e.target.value })} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
            <option value="claude-cli">Claude Code (local CLI — no API key)</option>
            <option value="anthropic">Anthropic API</option>
            <option value="openai">OpenAI API</option>
          </select>
        </div>

        {settings.aiProvider === "openai" && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">OpenAI API Key</label>
            <input type="password" value={settings.openaiApiKey} onChange={(e) => setSettings({ ...settings, openaiApiKey: e.target.value })} placeholder="sk-..." className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
          </div>
        )}

        {settings.aiProvider === "anthropic" && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Anthropic API Key</label>
            <input type="password" value={settings.anthropicApiKey} onChange={(e) => setSettings({ ...settings, anthropicApiKey: e.target.value })} placeholder="sk-ant-..." className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
          </div>
        )}

        {settings.aiProvider === "claude-cli" && (
          <p className="text-xs text-zinc-500">Uses the locally installed <code className="bg-zinc-800 px-1 rounded">claude</code> CLI. No API key needed.</p>
        )}
      </div>

      {/* Defaults */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-4">
        <h3 className="font-medium text-sm">Defaults</h3>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Default Extension Path</label>
          <input value={settings.defaultExtensionPath} onChange={(e) => setSettings({ ...settings, defaultExtensionPath: e.target.value })} placeholder="../iframe-bridge-extension" className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" id="defaultHeadless" checked={settings.defaultHeadless} onChange={(e) => setSettings({ ...settings, defaultHeadless: e.target.checked })} className="rounded border-zinc-600" />
          <label htmlFor="defaultHeadless" className="text-sm">Run tests headless by default</label>
        </div>
      </div>

      <button onClick={save} disabled={saving} className="flex items-center gap-1 text-sm px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50">
        <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : saved ? "Saved!" : "Save Settings"}
      </button>
    </div>
  );
}
