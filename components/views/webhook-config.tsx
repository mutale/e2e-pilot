"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Webhook,
  ToggleLeft,
  ToggleRight,
  GitBranch,
} from "lucide-react";

type WebhookInfo = {
  id: string;
  provider: string;
  repoUrl: string;
  secret: string;
  events: string;
  targetType: string;
  targetId: string;
  enabled: boolean;
  createdAt: string;
};

type Block = {
  id: string;
  name: string;
};

type Props = {
  workspaceId: string;
};

const eventOptions = [
  { value: "push", label: "Push" },
  { value: "pull_request", label: "Pull Request" },
];

const providerOptions = [
  { value: "github", label: "GitHub" },
  { value: "gitlab", label: "GitLab" },
];

export function WebhookConfigView({ workspaceId }: Props) {
  const [webhooks, setWebhooks] = useState<WebhookInfo[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [provider, setProvider] = useState("github");
  const [repoUrl, setRepoUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    "push",
    "pull_request",
  ]);
  const [targetId, setTargetId] = useState("");
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchWebhooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/webhooks`);
      if (res.ok) {
        setWebhooks(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const fetchBlocks = useCallback(async () => {
    try {
      const res = await fetch("/api/blocks");
      if (res.ok) {
        const data = await res.json();
        setBlocks(
          data.map((b: { id: string; name: string }) => ({
            id: b.id,
            name: b.name,
          }))
        );
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchWebhooks();
    fetchBlocks();
  }, [fetchWebhooks, fetchBlocks]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/webhooks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          repoUrl,
          events: selectedEvents.join(","),
          targetType: "block",
          targetId,
        }),
      });
      if (res.ok) {
        setRepoUrl("");
        setTargetId("");
        setSelectedEvents(["push", "pull_request"]);
        setProvider("github");
        setShowCreate(false);
        fetchWebhooks();
      }
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (webhook: WebhookInfo) => {
    await fetch(
      `/api/workspaces/${workspaceId}/webhooks/${webhook.id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !webhook.enabled }),
      }
    );
    fetchWebhooks();
  };

  const handleDelete = async (webhookId: string) => {
    await fetch(
      `/api/workspaces/${workspaceId}/webhooks/${webhookId}`,
      { method: "DELETE" }
    );
    setDeleteConfirm(null);
    fetchWebhooks();
  };

  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getBlockName = (blockId: string) => {
    const block = blocks.find((b) => b.id === blockId);
    return block?.name || blockId;
  };

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/github`
      : "/api/webhooks/github";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Webhook Integrations</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Trigger test runs from GitHub or GitLab events
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Webhook
        </button>
      </div>

      {/* Setup instructions */}
      <div className="p-3 bg-blue-500/5 border border-blue-500/20 rounded-lg">
        <p className="text-xs text-muted-foreground">
          Add this URL to your GitHub repo{" "}
          <span className="font-medium text-foreground">
            Settings &rarr; Webhooks
          </span>
          :
        </p>
        <div className="flex items-center gap-2 mt-1.5">
          <code className="flex-1 text-xs bg-secondary px-2.5 py-1.5 rounded font-mono break-all select-all">
            {webhookUrl}
          </code>
          <button
            onClick={() => handleCopy(webhookUrl, "url")}
            className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors shrink-0"
            title="Copy URL"
          >
            {copiedId === "url" ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="p-4 bg-secondary/50 border border-border rounded-lg space-y-3">
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {providerOptions.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Repository URL
            </label>
            <input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Events
            </label>
            <div className="flex gap-3">
              {eventOptions.map((ev) => (
                <label key={ev.value} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(ev.value)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedEvents([...selectedEvents, ev.value]);
                      } else {
                        setSelectedEvents(
                          selectedEvents.filter((s) => s !== ev.value)
                        );
                      }
                    }}
                    className="rounded border-border"
                  />
                  <span className="text-sm">{ev.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Target Block
            </label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Select a block...</option>
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleCreate}
              disabled={creating || !targetId}
              className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Webhook"}
            </button>
            <button
              onClick={() => {
                setShowCreate(false);
                setRepoUrl("");
                setTargetId("");
              }}
              className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent text-muted-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Webhook list */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
          Loading...
        </div>
      ) : webhooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Webhook className="h-8 w-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm text-muted-foreground">No webhooks configured</p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            Add a webhook to trigger test runs from Git events
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {webhooks.map((wh) => (
            <div
              key={wh.id}
              className={`p-3 bg-secondary/50 border border-border rounded-lg ${
                !wh.enabled ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <GitBranch className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium capitalize">
                        {wh.provider}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 font-medium">
                        {wh.events
                          .split(",")
                          .map((e) => e.trim())
                          .join(", ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      {wh.repoUrl && (
                        <span className="text-[11px] text-muted-foreground truncate">
                          {wh.repoUrl}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        Target: {getBlockName(wh.targetId)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-3">
                  {/* Copy secret */}
                  <button
                    onClick={() => handleCopy(wh.secret, wh.id)}
                    className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    title="Copy webhook secret"
                  >
                    {copiedId === wh.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {/* Toggle */}
                  <button
                    onClick={() => handleToggle(wh)}
                    className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    title={wh.enabled ? "Disable" : "Enable"}
                  >
                    {wh.enabled ? (
                      <ToggleRight className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <ToggleLeft className="h-4 w-4" />
                    )}
                  </button>
                  {/* Delete */}
                  {deleteConfirm === wh.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDelete(wh.id)}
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
                      onClick={() => setDeleteConfirm(wh.id)}
                      className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete webhook"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
