"use client";

import { useState, useEffect } from "react";
import { X, Save, KeyRound, Loader2, Check, Shield, Globe } from "lucide-react";

type Props = {
  blockId: string;
  onClose: () => void;
  onRefresh: () => void;
};

export function BlockDetail({ blockId, onClose, onRefresh }: Props) {
  const [block, setBlock] = useState<{
    id: string;
    name: string;
    startUrl: string;
    authRequired: boolean;
    authStoragePath: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [authMessage, setAuthMessage] = useState("");

  useEffect(() => {
    fetch(`/api/blocks/${blockId}`).then((r) => r.json()).then(setBlock);
  }, [blockId]);

  const save = async () => {
    if (!block) return;
    setSaving(true);
    await fetch(`/api/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: block.name, startUrl: block.startUrl, authRequired: block.authRequired }),
    });
    setSaving(false);
    onRefresh();
    onClose();
  };

  const handleAuth = async () => {
    if (!block?.startUrl) { setAuthMessage("Set a Start URL first."); return; }
    setAuthenticating(true);
    setAuthMessage("");
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blockId }),
      });
      const data = await res.json();
      if (data.error) {
        setAuthMessage(`Error: ${data.error}`);
        setAuthenticating(false);
        return;
      }
      setAuthMessage("Browser opened. Log in and click 'Save Auth & Close'.");

      // Poll for auth completion — check when authStoragePath gets set
      const pollId = setInterval(async () => {
        try {
          const r = await fetch(`/api/blocks/${blockId}`);
          const updated = await r.json();
          if (updated.authStoragePath) {
            clearInterval(pollId);
            setBlock(updated);
            setAuthenticating(false);
            setAuthMessage("");
            onRefresh(); // Refresh tree data so badges update
          }
        } catch {
          // ignore poll errors
        }
      }, 2000);

      // Stop polling after 5 minutes
      setTimeout(() => {
        clearInterval(pollId);
        setAuthenticating(false);
      }, 5 * 60 * 1000);
    } catch (err) {
      setAuthMessage(`Failed: ${err}`);
      setAuthenticating(false);
    }
  };

  return (
    <div className="w-full max-w-lg mx-0 md:mx-4 bg-card border border-border rounded-t-xl md:rounded-xl shadow-2xl overflow-hidden max-h-[90vh] md:max-h-none">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center"
            style={{ background: "var(--gradient-accent)" }}
          >
            <Globe className="h-3.5 w-3.5 text-white" />
          </div>
          <h2 className="text-sm font-semibold">Block Settings</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="overflow-y-auto max-h-[calc(90vh-8rem)] p-5 space-y-4">
        {!block ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
            Loading...
          </div>
        ) : (
          <>
            {/* Name */}
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Name</label>
              <input
                value={block.name || ""}
                onChange={(e) => setBlock({ ...block, name: e.target.value })}
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Start URL */}
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Start URL</label>
              <input
                value={block.startUrl || ""}
                onChange={(e) => setBlock({ ...block, startUrl: e.target.value })}
                placeholder="https://example.com"
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Auth */}
            <div className="border-t border-border pt-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={block.authRequired || false}
                    onChange={(e) => setBlock({ ...block, authRequired: e.target.checked })}
                    className="rounded border-border"
                  />
                  <span className="text-sm">Authentication required</span>
                </label>
                {block.authRequired && (
                  <button
                    onClick={handleAuth}
                    disabled={authenticating}
                    className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 transition-colors disabled:opacity-50"
                  >
                    {authenticating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : block.authStoragePath ? (
                      <Shield className="h-3.5 w-3.5" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" />
                    )}
                    {authenticating
                      ? "Launching..."
                      : block.authStoragePath
                      ? "Re-authenticate"
                      : "Authenticate"}
                  </button>
                )}
              </div>
              {block.authRequired && block.authStoragePath && (
                <p className="text-xs text-emerald-500 flex items-center gap-1">
                  <Check className="h-3 w-3" /> Auth credentials saved
                </p>
              )}
              {authMessage && (
                <p
                  className={`text-xs ${
                    authMessage.startsWith("Error") || authMessage.startsWith("Failed")
                      ? "text-destructive"
                      : "text-amber-400"
                  }`}
                >
                  {authMessage}
                </p>
              )}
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
          disabled={saving || !block}
          className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
