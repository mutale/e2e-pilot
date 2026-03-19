"use client";

import { useState, useEffect } from "react";
import { X, Key, Check } from "lucide-react";

type Props = {
  onClose: () => void;
};

export function SettingsView({ onClose }: Props) {
  const [settings, setSettings] = useState<{
    aiProvider: string;
    aiModel: string;
    openaiApiKey: string;
    anthropicApiKey: string;
    geminiApiKey: string;
    defaultExtensionPath: string;
    defaultHeadless: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings);
  }, []);

  const save = async () => {
    setSaving(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    onClose();
  };

  const providers = [
    { value: "claude-cli", label: "Claude Code CLI", desc: "No API key — uses local CLI" },
    { value: "anthropic", label: "Anthropic API", desc: "Requires API key" },
    { value: "openai", label: "OpenAI API", desc: "Requires API key" },
    { value: "gemini", label: "Google Gemini", desc: "Requires API key" },
  ];

  const modelSuggestions: Record<string, string[]> = {
    "claude-cli": [],
    anthropic: ["claude-sonnet-4-20250514", "claude-opus-4-20250514", "claude-haiku-35-20241022"],
    openai: ["gpt-4o", "gpt-4o-mini", "o3-mini"],
    gemini: ["gemini-2.0-flash", "gemini-2.5-pro-preview-05-06", "gemini-2.0-flash-lite"],
  };

  return (
    <div className="w-full max-w-lg mx-0 md:mx-4 bg-card border border-border rounded-t-xl md:rounded-xl shadow-2xl overflow-hidden max-h-[90vh] md:max-h-none">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <h2 className="text-base font-semibold">Settings</h2>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="overflow-y-auto max-h-[calc(90vh-8rem)] p-5 space-y-5">
        {!settings ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
            Loading...
          </div>
        ) : (
          <>
            {/* AI Provider */}
            <div className="space-y-3">
              <label className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">
                AI Provider
              </label>
              <div className="space-y-2">
                {providers.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => {
                      const newSettings = { ...settings, aiProvider: p.value };
                      const suggestions = modelSuggestions[p.value] || [];
                      if (settings.aiModel && !suggestions.includes(settings.aiModel)) {
                        newSettings.aiModel = "";
                      }
                      setSettings(newSettings);
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                      settings.aiProvider === p.value
                        ? "bg-primary/10 border-2 border-primary/30"
                        : "bg-secondary border border-border hover:bg-accent"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-150 ${
                        settings.aiProvider === p.value
                          ? "border-primary"
                          : "border-muted-foreground/30"
                      }`}
                    >
                      {settings.aiProvider === p.value && (
                        <div className="w-2 h-2 rounded-full bg-primary transition-all duration-150" />
                      )}
                    </div>
                    <div>
                      <span className="text-sm font-medium">{p.label}</span>
                      <p className="text-[11px] text-muted-foreground">{p.desc}</p>
                    </div>
                  </button>
                ))}
              </div>

              {settings.aiProvider === "openai" && (
                <div>
                  <label className="text-[11px] text-muted-foreground flex items-center gap-1 mb-1">
                    <Key className="h-3 w-3" /> OpenAI API Key
                  </label>
                  <input
                    type="password"
                    value={settings.openaiApiKey || ""}
                    onChange={(e) => setSettings({ ...settings, openaiApiKey: e.target.value })}
                    placeholder="sk-..."
                    className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              )}

              {settings.aiProvider === "anthropic" && (
                <div>
                  <label className="text-[11px] text-muted-foreground flex items-center gap-1 mb-1">
                    <Key className="h-3 w-3" /> Anthropic API Key
                  </label>
                  <input
                    type="password"
                    value={settings.anthropicApiKey || ""}
                    onChange={(e) => setSettings({ ...settings, anthropicApiKey: e.target.value })}
                    placeholder="sk-ant-..."
                    className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              )}

              {settings.aiProvider === "gemini" && (
                <div>
                  <label className="text-[11px] text-muted-foreground flex items-center gap-1 mb-1">
                    <Key className="h-3 w-3" /> Gemini API Key
                  </label>
                  <input
                    type="password"
                    value={settings.geminiApiKey || ""}
                    onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
                    placeholder="AIza..."
                    className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              )}

              {settings.aiProvider === "claude-cli" && (
                <p className="text-[11px] text-emerald-500 flex items-center gap-1.5 p-2 bg-emerald-500/5 rounded-lg">
                  <Check className="h-3 w-3" /> Uses local{" "}
                  <code className="bg-muted px-1 rounded text-foreground">claude</code> CLI. No API
                  key needed.
                </p>
              )}
            </div>

            {/* AI Model */}
            {settings.aiProvider !== "claude-cli" && (
              <div className="space-y-3">
                <label className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">
                  AI Model
                </label>
                <div>
                  <input
                    value={settings.aiModel || ""}
                    onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
                    placeholder="Leave blank for default"
                    className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  {(modelSuggestions[settings.aiProvider] || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {modelSuggestions[settings.aiProvider].map((m: string) => (
                        <button
                          key={m}
                          onClick={() => setSettings({ ...settings, aiModel: m })}
                          className={`text-xs px-2 py-1 rounded-md transition-colors ${
                            settings.aiModel === m
                              ? "bg-primary/15 text-primary border border-primary/30"
                              : "bg-secondary text-muted-foreground border border-border hover:bg-accent"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Defaults */}
            <div className="space-y-3">
              <label className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">
                Defaults
              </label>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">
                  Default Extension Path
                </label>
                <input
                  value={settings.defaultExtensionPath || ""}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultExtensionPath: e.target.value })
                  }
                  placeholder="../iframe-bridge-extension"
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.defaultHeadless || false}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultHeadless: e.target.checked })
                  }
                  className="rounded border-border"
                />
                <span className="text-sm">Run tests headless by default</span>
              </label>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border">
        <button
          onClick={onClose}
          className="text-sm px-4 py-2 rounded-lg bg-secondary hover:bg-accent text-foreground transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={save}
          disabled={saving || !settings}
          className="text-sm px-4 py-2 rounded-lg text-white hover:opacity-90 transition-colors disabled:opacity-50"
          style={{ background: "var(--gradient-accent)" }}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
