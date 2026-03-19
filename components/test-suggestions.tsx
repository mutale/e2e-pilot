"use client";

import { useState, useEffect } from "react";
import { X, Loader2, Sparkles, CheckSquare, Square, AlertTriangle } from "lucide-react";

type Suggestion = {
  name: string;
  description: string;
  freeText: string;
  priority: string;
  category: string;
};

type Props = {
  url: string;
  sectionId: string;
  onAdd: (tests: Array<{ name: string; freeText: string }>) => void;
  onClose: () => void;
};

const priorityStyles: Record<string, { bg: string; text: string; border: string }> = {
  high: { bg: "rgba(239,68,68,0.1)", text: "rgb(239,68,68)", border: "rgba(239,68,68,0.3)" },
  medium: { bg: "rgba(234,179,8,0.1)", text: "rgb(202,138,4)", border: "rgba(234,179,8,0.3)" },
  low: { bg: "rgba(34,197,94,0.1)", text: "rgb(22,163,74)", border: "rgba(34,197,94,0.3)" },
};

const categoryStyles: Record<string, string> = {
  navigation: "bg-blue-500/10 text-blue-500 border-blue-500/30",
  form: "bg-purple-500/10 text-purple-500 border-purple-500/30",
  interaction: "bg-cyan-500/10 text-cyan-500 border-cyan-500/30",
  validation: "bg-orange-500/10 text-orange-500 border-orange-500/30",
  accessibility: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  "error-handling": "bg-red-500/10 text-red-500 border-red-500/30",
};

export function TestSuggestions({ url, sectionId, onAdd, onClose }: Props) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function analyze() {
      try {
        const res = await fetch("/api/suggest-tests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, sectionId }),
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to analyze page");
        }
        const data = await res.json();
        if (!cancelled) {
          setSuggestions(data.suggestions || []);
          // Select all by default
          setSelected(new Set((data.suggestions || []).map((_: Suggestion, i: number) => i)));
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError((err as Error).message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    analyze();
    return () => { cancelled = true; };
  }, [url, sectionId]);

  const toggleSelect = (idx: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(suggestions.map((_, i) => i)));
  const deselectAll = () => setSelected(new Set());

  const handleAdd = async () => {
    setAdding(true);
    const tests = suggestions
      .filter((_, i) => selected.has(i))
      .map(s => ({ name: s.name, freeText: s.freeText }));
    await onAdd(tests);
    setAdding(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-card border border-border rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--gradient-accent)", opacity: 0.8 }}>
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">AI Test Suggestions</h3>
              <p className="text-xs text-muted-foreground truncate max-w-md">{url}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Analyzing page structure...</p>
              <p className="text-xs text-muted-foreground/60">Crawling the page and generating suggestions</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <AlertTriangle className="h-8 w-8 text-destructive" />
              <p className="text-sm text-destructive font-medium">Analysis failed</p>
              <p className="text-xs text-muted-foreground text-center max-w-sm">{error}</p>
              <button onClick={onClose} className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors mt-2">
                Close
              </button>
            </div>
          )}

          {!loading && !error && suggestions.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <p className="text-sm text-muted-foreground">No suggestions generated.</p>
              <button onClick={onClose} className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors">
                Close
              </button>
            </div>
          )}

          {!loading && !error && suggestions.length > 0 && (
            <div className="space-y-2">
              {suggestions.map((s, idx) => {
                const isSelected = selected.has(idx);
                const pStyle = priorityStyles[s.priority] || priorityStyles.medium;
                const cClass = categoryStyles[s.category] || "bg-secondary text-muted-foreground border-border";

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleSelect(idx)}
                    className={`w-full text-left rounded-lg border p-3 transition-all ${
                      isSelected
                        ? "border-primary/40 bg-primary/5"
                        : "border-border hover:border-border/80 hover:bg-accent/50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5 shrink-0">
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-primary" />
                        ) : (
                          <Square className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{s.name}</span>
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full border font-medium"
                            style={{
                              backgroundColor: pStyle.bg,
                              color: pStyle.text,
                              borderColor: pStyle.border,
                            }}
                          >
                            {s.priority}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-medium ${cClass}`}>
                            {s.category}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{s.description}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {!loading && !error && suggestions.length > 0 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-border shrink-0">
            <div className="flex items-center gap-2">
              <button onClick={selectAll} className="text-xs px-2 py-1 rounded-md bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                Select All
              </button>
              <button onClick={deselectAll} className="text-xs px-2 py-1 rounded-md bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                Deselect All
              </button>
              <span className="text-xs text-muted-foreground">
                {selected.size} of {suggestions.length} selected
              </span>
            </div>
            <button
              onClick={handleAdd}
              disabled={selected.size === 0 || adding}
              className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {adding ? "Adding..." : `Add ${selected.size} Test${selected.size !== 1 ? "s" : ""}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
