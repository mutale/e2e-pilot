"use client";

import { useState, useEffect, useCallback } from "react";
import { X, Users, Trash2, UserPlus, Building2, Shield } from "lucide-react";

type Member = {
  id: string;
  role: string;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    image: string;
  };
};

type WorkspaceDetail = {
  id: string;
  name: string;
  slug: string;
  role: string;
  members: Member[];
};

type Props = {
  workspaceId: string;
  onClose: () => void;
  onDeleted?: () => void;
};

const roleBadgeStyles: Record<string, string> = {
  owner: "bg-amber-500/15 text-amber-600",
  admin: "bg-blue-500/15 text-blue-500",
  editor: "bg-emerald-500/15 text-emerald-500",
  viewer: "bg-gray-500/15 text-gray-500",
};

const roleOptions = ["admin", "editor", "viewer"] as const;

export function WorkspaceSettingsView({ workspaceId, onClose, onDeleted }: Props) {
  const [workspace, setWorkspace] = useState<WorkspaceDetail | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("editor");
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}`);
    if (!res.ok) return;
    const data = await res.json();
    setWorkspace(data);
    setName(data.name);
  }, [workspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  const isAdmin = workspace?.role === "owner" || workspace?.role === "admin";
  const isOwner = workspace?.role === "owner";

  const saveName = async () => {
    if (!name.trim() || name.trim() === workspace?.name) return;
    setSaving(true);
    setError("");
    const res = await fetch(`/api/workspaces/${workspaceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to save");
    }
    setSaving(false);
    load();
  };

  const invite = async () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setError("");
    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to invite");
    } else {
      setInviteEmail("");
      setShowInvite(false);
    }
    setInviting(false);
    load();
  };

  const changeRole = async (memberId: string, newRole: string) => {
    setError("");
    const res = await fetch(`/api/workspaces/${workspaceId}/members/${memberId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to update role");
    }
    load();
  };

  const removeMember = async (memberId: string) => {
    if (!confirm("Remove this member from the workspace?")) return;
    setError("");
    const res = await fetch(`/api/workspaces/${workspaceId}/members/${memberId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to remove member");
    }
    load();
  };

  const deleteWorkspace = async () => {
    const res = await fetch(`/api/workspaces/${workspaceId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to delete workspace");
      return;
    }
    onDeleted?.();
    onClose();
  };

  return (
    <div className="w-full max-w-lg mx-0 md:mx-4 bg-card border border-border rounded-t-xl md:rounded-xl shadow-2xl overflow-hidden max-h-[90vh] md:max-h-none">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Workspace Settings</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="overflow-y-auto max-h-[calc(90vh-8rem)] p-5 space-y-5">
        {!workspace ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
            Loading...
          </div>
        ) : (
          <>
            {error && (
              <div className="text-sm text-red-500 bg-red-500/10 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            {/* Name */}
            <div className="space-y-2">
              <label className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">
                Workspace Name
              </label>
              <div className="flex gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isAdmin}
                  className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                />
                {isAdmin && name.trim() !== workspace.name && (
                  <button
                    onClick={saveName}
                    disabled={saving}
                    className="text-sm px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {saving ? "..." : "Save"}
                  </button>
                )}
              </div>
            </div>

            {/* Slug */}
            <div className="space-y-2">
              <label className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">
                Slug
              </label>
              <input
                value={workspace.slug}
                disabled
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm opacity-50"
              />
              <p className="text-[11px] text-muted-foreground">
                Slug cannot be changed after creation.
              </p>
            </div>

            {/* Members */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium flex items-center gap-1.5">
                  <Users className="h-3 w-3" />
                  Members ({workspace.members.length})
                </label>
                {isAdmin && (
                  <button
                    onClick={() => setShowInvite((o) => !o)}
                    className="text-[11px] flex items-center gap-1 text-primary hover:text-primary/80 transition-colors font-medium"
                  >
                    <UserPlus className="h-3 w-3" />
                    Invite
                  </button>
                )}
              </div>

              {/* Invite form */}
              {showInvite && (
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="user@email.com"
                      className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      onKeyDown={(e) => e.key === "Enter" && invite()}
                    />
                  </div>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="bg-input border border-border rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {roleOptions.map((r) => (
                      <option key={r} value={r}>
                        {r.charAt(0).toUpperCase() + r.slice(1)}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={invite}
                    disabled={inviting || !inviteEmail.trim()}
                    className="text-sm px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {inviting ? "..." : "Add"}
                  </button>
                </div>
              )}

              {/* Members list */}
              <div className="space-y-1">
                {workspace.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/50"
                  >
                    {/* Avatar */}
                    <div className="w-7 h-7 rounded-full bg-accent flex items-center justify-center shrink-0 text-xs font-medium text-muted-foreground">
                      {m.user.name
                        ? m.user.name.charAt(0).toUpperCase()
                        : m.user.email.charAt(0).toUpperCase()}
                    </div>
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {m.user.name || m.user.email}
                      </div>
                      {m.user.name && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          {m.user.email}
                        </div>
                      )}
                    </div>
                    {/* Role badge / selector */}
                    {isAdmin && m.role !== "owner" ? (
                      <select
                        value={m.role}
                        onChange={(e) => changeRole(m.id, e.target.value)}
                        className="text-[11px] px-1.5 py-0.5 rounded-md border border-border bg-input focus:outline-none focus:ring-1 focus:ring-ring"
                      >
                        {roleOptions.map((r) => (
                          <option key={r} value={r}>
                            {r.charAt(0).toUpperCase() + r.slice(1)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize ${
                          roleBadgeStyles[m.role] ?? roleBadgeStyles.viewer
                        }`}
                      >
                        {m.role}
                      </span>
                    )}
                    {/* Remove button */}
                    {isAdmin && m.role !== "owner" && (
                      <button
                        onClick={() => removeMember(m.id)}
                        className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-red-500 transition-colors"
                        title="Remove member"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Danger Zone */}
            {isOwner && (
              <div className="space-y-2 pt-2 border-t border-border">
                <label className="text-[11px] text-red-500 uppercase tracking-wide font-medium flex items-center gap-1.5">
                  <Shield className="h-3 w-3" />
                  Danger Zone
                </label>
                {!confirmDelete ? (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="text-sm px-4 py-2 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    Delete Workspace
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-red-500">Are you sure?</span>
                    <button
                      onClick={deleteWorkspace}
                      className="text-sm px-3 py-1.5 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
                    >
                      Yes, delete
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent text-foreground transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border">
        <button
          onClick={onClose}
          className="text-sm px-4 py-2 rounded-lg bg-secondary hover:bg-accent text-foreground transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
}
