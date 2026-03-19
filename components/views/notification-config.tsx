"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, Bell, BellOff, Send, Pencil } from "lucide-react";

type NotificationConfigInfo = {
  id: string;
  type: string;
  webhookUrl: string;
  events: string;
  enabled: boolean;
  createdAt: string;
};

type Props = {
  workspaceId: string;
};

const EVENT_OPTIONS = [
  { value: "run-complete", label: "Run Complete" },
  { value: "test-fail", label: "Test Fail" },
  { value: "test-error", label: "Test Error" },
  { value: "test-pass", label: "Test Pass" },
];

const TYPE_OPTIONS = [
  { value: "slack", label: "Slack" },
  { value: "webhook", label: "Generic Webhook" },
];

function maskUrl(url: string): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    const pathParts = u.pathname.split("/");
    if (pathParts.length > 2) {
      const last = pathParts[pathParts.length - 1];
      return `${u.origin}/.../${last.slice(0, 6)}***`;
    }
    return `${u.origin}/***`;
  } catch {
    return url.slice(0, 20) + "***";
  }
}

export function NotificationConfigView({ workspaceId }: Props) {
  const [configs, setConfigs] = useState<NotificationConfigInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  // Form state
  const [formType, setFormType] = useState("slack");
  const [formUrl, setFormUrl] = useState("");
  const [formEvents, setFormEvents] = useState<string[]>(["run-complete", "test-fail"]);

  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/notifications`);
      if (res.ok) {
        setConfigs(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const handleCreate = async () => {
    if (!formUrl.trim()) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/notifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: formType,
        webhookUrl: formUrl.trim(),
        events: formEvents.join(","),
      }),
    });
    if (res.ok) {
      resetForm();
      setShowCreate(false);
      fetchConfigs();
    }
  };

  const handleUpdate = async (id: string) => {
    const res = await fetch(
      `/api/workspaces/${workspaceId}/notifications/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: formUrl.trim() || undefined,
          events: formEvents.join(","),
        }),
      }
    );
    if (res.ok) {
      resetForm();
      setEditingId(null);
      fetchConfigs();
    }
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    await fetch(`/api/workspaces/${workspaceId}/notifications/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    fetchConfigs();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/workspaces/${workspaceId}/notifications/${id}`, {
      method: "DELETE",
    });
    setDeleteConfirm(null);
    fetchConfigs();
  };

  const handleTest = async (config: NotificationConfigInfo) => {
    setTesting(config.id);
    try {
      // Send a test notification by directly posting to the webhook
      const payload =
        config.type === "slack"
          ? {
              attachments: [
                {
                  color: "#3b82f6",
                  blocks: [
                    {
                      type: "section",
                      text: {
                        type: "mrkdwn",
                        text: "\uD83D\uDD14 *E2E Pilot \u2014 Test Notification*\nThis is a test notification from E2E Pilot. Your webhook is configured correctly!",
                      },
                    },
                  ],
                },
              ],
            }
          : {
              event: "test",
              message: "Test notification from E2E Pilot",
              timestamp: new Date().toISOString(),
            };

      await fetch(config.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Silently handle — CORS may block client-side webhook calls
      console.warn("Test notification may have been blocked by CORS");
    } finally {
      setTesting(null);
    }
  };

  const resetForm = () => {
    setFormType("slack");
    setFormUrl("");
    setFormEvents(["run-complete", "test-fail"]);
  };

  const startEdit = (config: NotificationConfigInfo) => {
    setEditingId(config.id);
    setFormType(config.type);
    setFormUrl(config.webhookUrl);
    setFormEvents(config.events.split(",").map((e) => e.trim()));
    setShowCreate(false);
  };

  const toggleEvent = (event: string) => {
    setFormEvents((prev) =>
      prev.includes(event)
        ? prev.filter((e) => e !== event)
        : [...prev, event]
    );
  };

  const renderForm = (onSubmit: () => void, submitLabel: string) => (
    <div className="p-4 bg-secondary/50 border border-border rounded-lg space-y-3">
      <div>
        <label className="text-[11px] text-muted-foreground block mb-1">
          Type
        </label>
        <select
          value={formType}
          onChange={(e) => setFormType(e.target.value)}
          className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {TYPE_OPTIONS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-[11px] text-muted-foreground block mb-1">
          Webhook URL
        </label>
        <input
          value={formUrl}
          onChange={(e) => setFormUrl(e.target.value)}
          placeholder={
            formType === "slack"
              ? "https://hooks.slack.com/services/..."
              : "https://your-server.com/webhook"
          }
          className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring font-mono"
          autoFocus
        />
      </div>
      <div>
        <label className="text-[11px] text-muted-foreground block mb-1">
          Events
        </label>
        <div className="flex flex-wrap gap-2">
          {EVENT_OPTIONS.map((ev) => (
            <label
              key={ev.value}
              className="flex items-center gap-1.5 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={formEvents.includes(ev.value)}
                onChange={() => toggleEvent(ev.value)}
                className="rounded border-border"
              />
              {ev.label}
            </label>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={onSubmit}
          disabled={!formUrl.trim() || formEvents.length === 0}
          className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {submitLabel}
        </button>
        <button
          onClick={() => {
            setShowCreate(false);
            setEditingId(null);
            resetForm();
          }}
          className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent text-muted-foreground transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Notifications</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Receive alerts via Slack or webhooks when tests complete
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingId(null);
            setShowCreate(true);
          }}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Notification
        </button>
      </div>

      {/* Create form */}
      {showCreate && renderForm(handleCreate, "Create")}

      {/* Config list */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
          Loading...
        </div>
      ) : configs.length === 0 && !showCreate ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Bell className="h-8 w-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm text-muted-foreground">
            No notifications configured
          </p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            Add a Slack or webhook integration to get notified about test
            results
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {configs.map((c) => (
            <div key={c.id}>
              {editingId === c.id ? (
                renderForm(() => handleUpdate(c.id), "Save Changes")
              ) : (
                <div className="flex items-center justify-between p-3 bg-secondary/50 border border-border rounded-lg">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {c.type === "slack" ? "Slack" : "Webhook"}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          c.enabled
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {c.enabled ? "Active" : "Disabled"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {maskUrl(c.webhookUrl)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {c.events.split(",").map((ev) => (
                        <span
                          key={ev}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground"
                        >
                          {ev.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 ml-3 flex items-center gap-1">
                    <button
                      onClick={() => handleTest(c)}
                      disabled={testing === c.id}
                      className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                      title="Send test notification"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleToggle(c.id, !c.enabled)}
                      className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                      title={c.enabled ? "Disable" : "Enable"}
                    >
                      {c.enabled ? (
                        <Bell className="h-3.5 w-3.5" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => startEdit(c)}
                      className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {deleteConfirm === c.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(c.id)}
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
                        onClick={() => setDeleteConfirm(c.id)}
                        className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-destructive transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
