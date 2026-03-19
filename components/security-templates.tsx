"use client";

import { useState } from "react";
import { X, Shield } from "lucide-react";
import {
  securityTemplates,
  securityCategories,
  getSecurityTemplatesByCategory,
  type SecurityTemplate,
} from "@/lib/security/templates";

type Props = {
  onSelect: (template: SecurityTemplate) => void;
  onClose: () => void;
};

function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, { bg: string; border: string; text: string }> = {
    critical: { bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.4)", text: "#ef4444" },
    high: { bg: "rgba(249,115,22,0.15)", border: "rgba(249,115,22,0.4)", text: "#f97316" },
    medium: { bg: "rgba(234,179,8,0.15)", border: "rgba(234,179,8,0.4)", text: "#eab308" },
    low: { bg: "rgba(59,130,246,0.15)", border: "rgba(59,130,246,0.4)", text: "#3b82f6" },
    info: { bg: "rgba(156,163,175,0.15)", border: "rgba(156,163,175,0.4)", text: "#9ca3af" },
  };

  const c = colors[severity] || colors.info;
  const label = severity.charAt(0).toUpperCase() + severity.slice(1);

  return (
    <span
      className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full border font-medium"
      style={{ backgroundColor: c.bg, borderColor: c.border, color: c.text }}
    >
      {label}
    </span>
  );
}

export function SecurityTemplates({ onSelect, onClose }: Props) {
  const [activeCategory, setActiveCategory] = useState<string>("All");

  const categories = ["All", ...securityCategories.map((c) => c.id)];

  const filtered =
    activeCategory === "All"
      ? securityTemplates
      : getSecurityTemplatesByCategory(activeCategory);

  const getCategoryLabel = (id: string) => {
    if (id === "All") return "All";
    const cat = securityCategories.find((c) => c.id === id);
    return cat ? `${cat.id}: ${cat.name}` : id;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-orange-500" />
            <h2 className="text-base font-semibold">Security Templates</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category pills */}
        <div className="flex gap-2 px-5 py-3 border-b border-border overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`text-xs px-3 py-1.5 rounded-full border whitespace-nowrap transition-colors ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary border-border text-muted-foreground hover:text-foreground hover:border-ring/50"
              }`}
            >
              {getCategoryLabel(cat)}
            </button>
          ))}
        </div>

        {/* Template grid */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filtered.map((template) => (
              <div
                key={template.id}
                className="bg-card border border-border rounded-lg p-4 flex flex-col gap-2 hover:border-ring/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{template.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] text-muted-foreground">{template.owaspCategory}</span>
                      <SeverityBadge severity={template.severity} />
                      {template.bridgeSpecific && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-500 font-medium">
                          Bridge
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{template.description}</p>
                <button
                  onClick={() => onSelect(template)}
                  className="mt-auto self-start text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors font-medium"
                >
                  Use Template
                </button>
              </div>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">
              No templates in this category.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
