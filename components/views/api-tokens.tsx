"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, Copy, Check, AlertTriangle, Key } from "lucide-react";

type ApiTokenInfo = {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
};

type Props = {
  workspaceId: string;
};

export function ApiTokensView({ workspaceId }: Props) {
  const [tokens, setTokens] = useState<ApiTokenInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newTokenName, setNewTokenName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchTokens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tokens`);
      if (res.ok) {
        setTokens(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchTokens();
  }, [fetchTokens]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTokenName || "API Token",
          expiresInDays,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCreatedToken(data.token);
        setNewTokenName("");
        setExpiresInDays(null);
        fetchTokens();
      }
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (tokenId: string) => {
    await fetch(`/api/workspaces/${workspaceId}/tokens/${tokenId}`, {
      method: "DELETE",
    });
    setDeleteConfirm(null);
    fetchTokens();
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (d: string | null) => {
    if (!d) return "Never";
    return new Date(d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const isExpired = (d: string | null) => {
    if (!d) return false;
    return new Date(d) < new Date();
  };

  // Created token display (shown once after creation)
  if (createdToken) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg space-y-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-amber-500">
                Copy your API token now
              </p>
              <p className="text-xs text-muted-foreground">
                This token will not be shown again. Store it in a secure
                location.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-secondary px-3 py-2 rounded-lg font-mono break-all select-all">
              {createdToken}
            </code>
            <button
              onClick={() => handleCopy(createdToken)}
              className="p-2 rounded-lg bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-colors shrink-0"
              title="Copy token"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
        <button
          onClick={() => {
            setCreatedToken(null);
            setShowCreate(false);
          }}
          className="text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">API Tokens</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Tokens for CI/CD pipeline integration
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Token
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="p-4 bg-secondary/50 border border-border rounded-lg space-y-3">
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Token Name
            </label>
            <input
              value={newTokenName}
              onChange={(e) => setNewTokenName(e.target.value)}
              placeholder="e.g. GitHub Actions"
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              autoFocus
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Expiration
            </label>
            <select
              value={expiresInDays ?? ""}
              onChange={(e) =>
                setExpiresInDays(
                  e.target.value ? Number(e.target.value) : null
                )
              }
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">No expiration</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="60">60 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year</option>
            </select>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleCreate}
              disabled={creating}
              className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Token"}
            </button>
            <button
              onClick={() => {
                setShowCreate(false);
                setNewTokenName("");
                setExpiresInDays(null);
              }}
              className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent text-muted-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Token list */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
          Loading...
        </div>
      ) : tokens.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Key className="h-8 w-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm text-muted-foreground">No API tokens yet</p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            Create a token to integrate with your CI/CD pipeline
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {tokens.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between p-3 bg-secondary/50 border border-border rounded-lg"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium truncate">
                    {t.name}
                  </span>
                  {t.expiresAt && isExpired(t.expiresAt) && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-medium">
                      Expired
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[11px] text-muted-foreground">
                    Created {formatDate(t.createdAt)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Last used: {formatDate(t.lastUsedAt)}
                  </span>
                  {t.expiresAt && !isExpired(t.expiresAt) && (
                    <span className="text-[11px] text-muted-foreground">
                      Expires {formatDate(t.expiresAt)}
                    </span>
                  )}
                </div>
              </div>
              <div className="shrink-0 ml-3">
                {deleteConfirm === t.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDelete(t.id)}
                      className="text-[11px] px-2 py-1 rounded bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(null)}
                      className="text-[11px] px-2 py-1 rounded bg-secondary hover:bg-accent text-muted-foreground transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleteConfirm(t.id)}
                    className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-destructive transition-colors"
                    title="Revoke token"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
