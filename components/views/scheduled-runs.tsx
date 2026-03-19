"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Trash2,
  Clock,
  Pencil,
  ToggleLeft,
  ToggleRight,
  CalendarClock,
} from "lucide-react";

type ScheduleInfo = {
  id: string;
  name: string;
  cronExpr: string;
  targetType: string;
  targetId: string;
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  createdAt: string;
};

type Block = {
  id: string;
  name: string;
};

type Props = {
  workspaceId: string;
  blocks: Block[];
};

const frequencyOptions = [
  { value: "30m", label: "Every 30 minutes" },
  { value: "@hourly", label: "Hourly" },
  { value: "6h", label: "Every 6 hours" },
  { value: "@daily", label: "Daily" },
  { value: "@weekly", label: "Weekly" },
];

function cronToHuman(expr: string): string {
  if (expr === "@hourly") return "Every hour";
  if (expr === "@daily") return "Every day";
  if (expr === "@weekly") return "Every week";
  const match = expr.match(/^(\d+)(m|h|d)$/);
  if (!match) return expr;
  const val = parseInt(match[1]);
  const unit = match[2] === "m" ? "minute" : match[2] === "h" ? "hour" : "day";
  return `Every ${val} ${unit}${val > 1 ? "s" : ""}`;
}

function formatDateTime(d: string | null): string {
  if (!d) return "Never";
  return new Date(d).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function ScheduledRunsView({ workspaceId, blocks }: Props) {
  const [schedules, setSchedules] = useState<ScheduleInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [cronExpr, setCronExpr] = useState("@daily");
  const [targetId, setTargetId] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/schedules`);
      if (res.ok) {
        setSchedules(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const resetForm = () => {
    setName("");
    setCronExpr("@daily");
    setTargetId("");
    setShowCreate(false);
    setEditId(null);
  };

  const handleCreate = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || "Scheduled Run",
          cronExpr,
          targetType: "block",
          targetId,
        }),
      });
      if (res.ok) {
        resetForm();
        fetchSchedules();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!editId) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/schedules/${editId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            cronExpr,
            targetType: "block",
            targetId,
          }),
        }
      );
      if (res.ok) {
        resetForm();
        fetchSchedules();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (schedule: ScheduleInfo) => {
    await fetch(
      `/api/workspaces/${workspaceId}/schedules/${schedule.id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !schedule.enabled }),
      }
    );
    fetchSchedules();
  };

  const handleDelete = async (scheduleId: string) => {
    await fetch(
      `/api/workspaces/${workspaceId}/schedules/${scheduleId}`,
      { method: "DELETE" }
    );
    setDeleteConfirm(null);
    fetchSchedules();
  };

  const startEdit = (schedule: ScheduleInfo) => {
    setEditId(schedule.id);
    setName(schedule.name);
    setCronExpr(schedule.cronExpr);
    setTargetId(schedule.targetId);
    setShowCreate(false);
  };

  const getBlockName = (blockId: string) => {
    const block = blocks.find((b) => b.id === blockId);
    return block?.name || blockId;
  };

  const isEditing = editId !== null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Scheduled Runs</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Automatically run tests on a recurring schedule
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowCreate(true);
          }}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Schedule
        </button>
      </div>

      {/* Create / Edit form */}
      {(showCreate || isEditing) && (
        <div className="p-4 bg-secondary/50 border border-border rounded-lg space-y-3">
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Nightly Regression"
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              autoFocus
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">
              Frequency
            </label>
            <select
              value={cronExpr}
              onChange={(e) => setCronExpr(e.target.value)}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {frequencyOptions.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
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
              onClick={isEditing ? handleUpdate : handleCreate}
              disabled={saving || !targetId || !name.trim()}
              className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : isEditing
                ? "Update Schedule"
                : "Create Schedule"}
            </button>
            <button
              onClick={resetForm}
              className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent text-muted-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Schedule list */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
          Loading...
        </div>
      ) : schedules.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <CalendarClock className="h-8 w-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm text-muted-foreground">
            No scheduled runs yet
          </p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            Create a schedule to run tests automatically
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {schedules.map((s) => (
            <div
              key={s.id}
              className={`p-3 bg-secondary/50 border border-border rounded-lg ${
                !s.enabled ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">
                        {s.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-500 font-medium whitespace-nowrap">
                        {cronToHuman(s.cronExpr)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-[11px] text-muted-foreground">
                        Target: {getBlockName(s.targetId)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Last: {formatDateTime(s.lastRunAt)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Next: {formatDateTime(s.nextRunAt)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-3">
                  {/* Edit */}
                  <button
                    onClick={() => startEdit(s)}
                    className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    title="Edit schedule"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {/* Toggle */}
                  <button
                    onClick={() => handleToggle(s)}
                    className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    title={s.enabled ? "Disable" : "Enable"}
                  >
                    {s.enabled ? (
                      <ToggleRight className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <ToggleLeft className="h-4 w-4" />
                    )}
                  </button>
                  {/* Delete */}
                  {deleteConfirm === s.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDelete(s.id)}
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
                      onClick={() => setDeleteConfirm(s.id)}
                      className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete schedule"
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
