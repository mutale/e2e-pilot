"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { bridgeTemplates, templateCategories, type BridgeTemplate } from "@/lib/bridge/templates";

type Props = {
  onSelect: (template: BridgeTemplate) => void;
  onClose: () => void;
};

export function BridgeTemplates({ onSelect, onClose }: Props) {
  const [activeCategory, setActiveCategory] = useState<string>("All");

  const categories = ["All", ...templateCategories];
  const filtered =
    activeCategory === "All"
      ? bridgeTemplates
      : bridgeTemplates.filter((t) => t.category === activeCategory);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-base font-semibold">Bridge Templates</h2>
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
              {cat}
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
                    <span className="text-[10px] text-muted-foreground">{template.category}</span>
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
        </div>
      </div>
    </div>
  );
}
