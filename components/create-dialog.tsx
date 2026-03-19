"use client";
import { useState } from "react";
import { X, Plus } from "lucide-react";

type Props = {
  title: string;
  description: string;
  placeholder: string;
  showUrl?: boolean;
  onConfirm: (name: string, url?: string) => void;
  onCancel: () => void;
};

export function CreateDialog({ title, description, placeholder, showUrl, onConfirm, onCancel }: Props) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  const handleConfirm = () => {
    if (name.trim()) {
      onConfirm(name.trim(), showUrl && url.trim() ? url.trim() : undefined);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md mx-0 md:mx-4 bg-card border border-border rounded-t-xl md:rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button onClick={onCancel} className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-sm text-muted-foreground">{description}</p>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={placeholder}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) handleConfirm(); }}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          {showUrl && (
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">Start URL <span className="text-muted-foreground/50">(optional)</span></label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) handleConfirm(); }}
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <p className="text-[10px] text-muted-foreground/60 mt-1">
                Provide a URL to automatically investigate and suggest test structure.
              </p>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button onClick={onCancel} className="text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors">
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!name.trim()}
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition-all disabled:opacity-40"
            style={{ background: "var(--gradient-accent)" }}
          >
            <Plus className="h-3.5 w-3.5" /> Create
          </button>
        </div>
      </div>
    </div>
  );
}
