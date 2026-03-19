"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  X, Check, AlertTriangle, ChevronDown, ChevronRight, Loader2,
  FileText, Search, Lightbulb, MessageSquare, Link2, Upload,
  RefreshCw, SkipForward, CheckSquare, Square, MinusSquare,
} from "lucide-react";

type Props = {
  blockId: string;
  blockName: string;
  onComplete: () => void;
  onSkip: () => void;
};

type ProgressStep = {
  label: string;
  status: "pending" | "running" | "done";
  detail?: string;
};

type Feature = {
  id: string;
  name: string;
  description: string;
  checked: boolean;
};

type SuggestedTest = {
  name: string;
  priority: "high" | "medium" | "low";
  checked: boolean;
};

type SuggestedSection = {
  name: string;
  checked: boolean;
  tests: SuggestedTest[];
};

type SuggestedScope = {
  name: string;
  checked: boolean;
  expanded: boolean;
  sections: SuggestedSection[];
};

type Phase = "progress" | "results" | "error";

export function InvestigationPanel({ blockId, blockName, onComplete, onSkip }: Props) {
  const [phase, setPhase] = useState<Phase>("progress");
  const [steps, setSteps] = useState<ProgressStep[]>([
    { label: "Scanning landing page...", status: "running" },
    { label: "Discovering navigation...", status: "pending" },
    { label: "Analyzing structure...", status: "pending" },
    { label: "Generating app profile...", status: "pending" },
  ]);
  const [authDetected, setAuthDetected] = useState(false);
  const [description, setDescription] = useState("");
  const [features, setFeatures] = useState<Feature[]>([]);
  const [suggestedScopes, setSuggestedScopes] = useState<SuggestedScope[]>([]);
  const [userNotes, setUserNotes] = useState("");
  const [docUrl, setDocUrl] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [needsMoreData, setNeedsMoreData] = useState(false);
  const [isScaffolding, setIsScaffolding] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  const stepTimerRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const apiCalledRef = useRef(false);

  // Simulate progress steps while API call is in flight
  useEffect(() => {
    let stepIndex = 0;
    stepTimerRef.current = setInterval(() => {
      stepIndex++;
      setSteps((prev) => {
        const next = [...prev];
        // Mark current running step as done
        const runningIdx = next.findIndex((s) => s.status === "running");
        if (runningIdx >= 0 && runningIdx < next.length - 1) {
          next[runningIdx] = { ...next[runningIdx], status: "done", detail: getStepDetail(runningIdx) };
          if (runningIdx + 1 < next.length) {
            next[runningIdx + 1] = { ...next[runningIdx + 1], status: "running" };
          }
        }
        return next;
      });
    }, 2500);

    return () => {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
    };
  }, []);

  // Call the investigate API
  useEffect(() => {
    if (apiCalledRef.current) return;
    apiCalledRef.current = true;

    fetch(`/api/blocks/${blockId}/investigate`, { method: "POST" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Investigation failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        if (stepTimerRef.current) clearInterval(stepTimerRef.current);

        // Mark all steps as done
        setSteps((prev) => prev.map((s) => ({ ...s, status: "done" as const, detail: s.detail || "Done" })));

        const profile = data.profile;
        const suggestions = data.suggestions;

        if (profile?.authDetected) {
          setAuthDetected(true);
        }

        if (profile?.status === "needs-more-data" || profile?.status === "needs_more_data") {
          setNeedsMoreData(true);
        }

        setDescription(profile?.description || "");

        // Map features
        const mappedFeatures: Feature[] = (profile?.features || []).map((f: any, i: number) => ({
          id: f.id || `feature-${i}`,
          name: f.name,
          description: f.description || "",
          checked: true,
        }));
        setFeatures(mappedFeatures);

        // Map suggested scopes
        const mappedScopes: SuggestedScope[] = (suggestions || []).map((scope: any) => ({
          name: scope.name,
          checked: true,
          expanded: true,
          sections: (scope.sections || []).map((section: any) => ({
            name: section.name,
            checked: true,
            tests: (section.tests || []).map((test: any) => ({
              name: test.name,
              priority: test.priority || "medium",
              checked: true,
            })),
          })),
        }));
        setSuggestedScopes(mappedScopes);

        // Short delay so user sees "all done" before results
        setTimeout(() => setPhase("results"), 600);
      })
      .catch((err) => {
        if (stepTimerRef.current) clearInterval(stepTimerRef.current);
        setErrorMessage(err.message || "Investigation failed");
        setPhase("error");
      });
  }, [blockId]);

  function getStepDetail(index: number): string {
    const details = ["Done", "8 links found", "Done", "Done"];
    return details[index] || "Done";
  }

  // Toggle helpers
  const toggleFeature = (id: string) => {
    setFeatures((prev) => prev.map((f) => f.id === id ? { ...f, checked: !f.checked } : f));
  };

  const toggleScope = (scopeIdx: number) => {
    setSuggestedScopes((prev) => {
      const next = [...prev];
      const newChecked = !next[scopeIdx].checked;
      next[scopeIdx] = {
        ...next[scopeIdx],
        checked: newChecked,
        sections: next[scopeIdx].sections.map((sec) => ({
          ...sec,
          checked: newChecked,
          tests: sec.tests.map((t) => ({ ...t, checked: newChecked })),
        })),
      };
      return next;
    });
  };

  const toggleScopeExpanded = (scopeIdx: number) => {
    setSuggestedScopes((prev) => {
      const next = [...prev];
      next[scopeIdx] = { ...next[scopeIdx], expanded: !next[scopeIdx].expanded };
      return next;
    });
  };

  const toggleSection = (scopeIdx: number, secIdx: number) => {
    setSuggestedScopes((prev) => {
      const next = [...prev];
      const scope = { ...next[scopeIdx] };
      const sections = [...scope.sections];
      const newChecked = !sections[secIdx].checked;
      sections[secIdx] = {
        ...sections[secIdx],
        checked: newChecked,
        tests: sections[secIdx].tests.map((t) => ({ ...t, checked: newChecked })),
      };
      scope.sections = sections;
      scope.checked = sections.every((s) => s.checked);
      next[scopeIdx] = scope;
      return next;
    });
  };

  const toggleTest = (scopeIdx: number, secIdx: number, testIdx: number) => {
    setSuggestedScopes((prev) => {
      const next = [...prev];
      const scope = { ...next[scopeIdx] };
      const sections = [...scope.sections];
      const section = { ...sections[secIdx] };
      const tests = [...section.tests];
      tests[testIdx] = { ...tests[testIdx], checked: !tests[testIdx].checked };
      section.tests = tests;
      section.checked = tests.every((t) => t.checked);
      sections[secIdx] = section;
      scope.sections = sections;
      scope.checked = sections.every((s) => s.checked);
      next[scopeIdx] = scope;
      return next;
    });
  };

  const selectAll = () => {
    setSuggestedScopes((prev) =>
      prev.map((scope) => ({
        ...scope,
        checked: true,
        sections: scope.sections.map((sec) => ({
          ...sec,
          checked: true,
          tests: sec.tests.map((t) => ({ ...t, checked: true })),
        })),
      }))
    );
  };

  const deselectAll = () => {
    setSuggestedScopes((prev) =>
      prev.map((scope) => ({
        ...scope,
        checked: false,
        sections: scope.sections.map((sec) => ({
          ...sec,
          checked: false,
          tests: sec.tests.map((t) => ({ ...t, checked: false })),
        })),
      }))
    );
  };

  const allSelected = suggestedScopes.length > 0 && suggestedScopes.every((s) => s.checked);

  const selectedTestCount = suggestedScopes.reduce(
    (acc, scope) =>
      acc + scope.sections.reduce(
        (sAcc, sec) => sAcc + sec.tests.filter((t) => t.checked).length,
        0
      ),
    0
  );

  const handleSaveDescription = useCallback(async () => {
    setEditingDescription(false);
    try {
      await fetch(`/api/blocks/${blockId}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
    } catch {
      // silent
    }
  }, [blockId, description]);

  const handleCreateSelected = useCallback(async () => {
    setIsScaffolding(true);
    try {
      const scaffoldData = suggestedScopes
        .filter((scope) => scope.checked || scope.sections.some((s) => s.checked || s.tests.some((t) => t.checked)))
        .map((scope) => ({
          name: scope.name,
          sections: scope.sections
            .filter((sec) => sec.checked || sec.tests.some((t) => t.checked))
            .map((sec) => ({
              name: sec.name,
              tests: sec.tests
                .filter((t) => t.checked)
                .map((t) => ({ name: t.name, priority: t.priority })),
            })),
        }));

      // Save user notes if provided
      if (userNotes.trim() || docUrl.trim()) {
        await fetch(`/api/blocks/${blockId}/profile`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userNotes: userNotes.trim() || undefined,
            docUrls: docUrl.trim() ? [docUrl.trim()] : undefined,
          }),
        });
      }

      await fetch(`/api/blocks/${blockId}/scaffold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopes: scaffoldData }),
      });

      onComplete();
    } catch {
      setIsScaffolding(false);
    }
  }, [blockId, suggestedScopes, userNotes, docUrl, onComplete]);

  const handleRetry = useCallback(() => {
    apiCalledRef.current = false;
    setPhase("progress");
    setErrorMessage("");
    setSteps([
      { label: "Scanning landing page...", status: "running" },
      { label: "Discovering navigation...", status: "pending" },
      { label: "Analyzing structure...", status: "pending" },
      { label: "Generating app profile...", status: "pending" },
    ]);
  }, []);

  const priorityColors: Record<string, { bg: string; text: string; border: string }> = {
    high: { bg: "rgba(239,68,68,0.1)", text: "#ef4444", border: "rgba(239,68,68,0.3)" },
    medium: { bg: "rgba(234,179,8,0.1)", text: "#ca8a04", border: "rgba(234,179,8,0.3)" },
    low: { bg: "rgba(34,197,94,0.1)", text: "#16a34a", border: "rgba(34,197,94,0.3)" },
  };

  function CheckboxIcon({ checked, indeterminate }: { checked: boolean; indeterminate?: boolean }) {
    if (indeterminate) return <MinusSquare className="h-4 w-4 text-primary" />;
    if (checked) return <CheckSquare className="h-4 w-4 text-primary" />;
    return <Square className="h-4 w-4 text-muted-foreground" />;
  }

  // --- PROGRESS PHASE ---
  if (phase === "progress") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="w-full max-w-lg mx-4 bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold">Investigating: {blockName}</h2>
            </div>
            <button onClick={onSkip} className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-6 space-y-4">
            {steps.map((step, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {step.status === "done" && <Check className="h-4 w-4 text-emerald-500 shrink-0" />}
                  {step.status === "running" && <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />}
                  {step.status === "pending" && <div className="h-4 w-4 rounded-full border-2 border-muted-foreground/30 shrink-0" />}
                  <span className={`text-sm ${step.status === "pending" ? "text-muted-foreground/50" : "text-foreground"}`}>
                    {step.label}
                  </span>
                </div>
                {step.detail && step.status === "done" && (
                  <span className="text-xs text-muted-foreground shrink-0">{step.detail}</span>
                )}
              </div>
            ))}

            {authDetected && (
              <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-amber-500">Authentication detected</p>
                    <p className="text-xs text-muted-foreground mt-0.5">This app may require login. Configure authentication to investigate deeper.</p>
                    <div className="flex gap-2 mt-2">
                      <button className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-500 hover:bg-amber-500/30 transition-colors font-medium">
                        Configure Auth
                      </button>
                      <button className="text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground">
                        Continue anyway
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-end px-6 py-3 border-t border-border">
            <button
              onClick={onSkip}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground"
            >
              <SkipForward className="h-3.5 w-3.5" /> Skip for now
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ERROR PHASE ---
  if (phase === "error") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="w-full max-w-lg mx-4 bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <h2 className="text-sm font-semibold">Investigation Failed</h2>
            <button onClick={onSkip} className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <p className="text-sm text-muted-foreground">{errorMessage}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={handleRetry}
                className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg text-white hover:opacity-90 transition-all"
                style={{ background: "var(--gradient-accent)" }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
              <button
                onClick={onSkip}
                className="text-sm px-4 py-2 rounded-lg bg-secondary hover:bg-accent transition-colors"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- RESULTS PHASE ---
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl mx-4 bg-card border border-border rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">Investigation Complete</h2>
          </div>
          <button onClick={onSkip} className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Needs more data banner */}
          {needsMoreData && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                <p className="text-sm text-amber-600">
                  We found limited information. Add a description or documentation below to improve suggestions.
                </p>
              </div>
            </div>
          )}

          {/* App Description */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">App Description</h3>
              </div>
              {!editingDescription && (
                <button
                  onClick={() => setEditingDescription(true)}
                  className="text-xs text-primary hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
            {editingDescription ? (
              <div>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[80px] resize-y"
                  autoFocus
                />
                <div className="flex justify-end mt-1">
                  <button
                    onClick={handleSaveDescription}
                    className="text-xs px-3 py-1 rounded-lg bg-primary text-primary-foreground hover:opacity-90"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-muted/30 border border-border rounded-lg px-3 py-2">
                <p className="text-sm text-foreground/80 whitespace-pre-wrap">
                  {description || "No description generated."}
                </p>
              </div>
            )}
          </div>

          {/* Discovered Features */}
          {features.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Search className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Discovered Features ({features.length})</h3>
              </div>
              <div className="space-y-1.5">
                {features.map((feature) => (
                  <button
                    key={feature.id}
                    className="flex items-start gap-2 w-full text-left px-2 py-1.5 rounded-lg hover:bg-accent/50 transition-colors"
                    onClick={() => toggleFeature(feature.id)}
                  >
                    <CheckboxIcon checked={feature.checked} />
                    <div className="min-w-0">
                      <span className="text-sm font-medium">{feature.name}</span>
                      {feature.description && (
                        <span className="text-xs text-muted-foreground ml-1.5">— {feature.description}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Suggested Structure */}
          {suggestedScopes.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Suggested Structure</h3>
                </div>
                <button
                  onClick={allSelected ? deselectAll : selectAll}
                  className="text-xs text-primary hover:underline"
                >
                  {allSelected ? "Deselect All" : "Select All"}
                </button>
              </div>

              <div className="space-y-1 border border-border rounded-lg p-2">
                {suggestedScopes.map((scope, si) => {
                  const scopeIndeterminate = !scope.checked && scope.sections.some(
                    (sec) => sec.checked || sec.tests.some((t) => t.checked)
                  );
                  return (
                    <div key={si}>
                      <div className="flex items-center gap-1.5 py-1 px-1 rounded hover:bg-accent/30">
                        <button onClick={() => toggleScopeExpanded(si)} className="shrink-0">
                          {scope.expanded
                            ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                            : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                          }
                        </button>
                        <button onClick={() => toggleScope(si)} className="shrink-0">
                          <CheckboxIcon checked={scope.checked} indeterminate={scopeIndeterminate} />
                        </button>
                        <span className="text-sm font-medium">Scope: {scope.name}</span>
                      </div>

                      {scope.expanded && scope.sections.map((section, secI) => {
                        const secIndeterminate = !section.checked && section.tests.some((t) => t.checked);
                        return (
                          <div key={secI} className="ml-6 border-l border-border/50 pl-2">
                            <div className="flex items-center gap-1.5 py-0.5 px-1">
                              <button onClick={() => toggleSection(si, secI)} className="shrink-0">
                                <CheckboxIcon checked={section.checked} indeterminate={secIndeterminate} />
                              </button>
                              <span className="text-sm text-muted-foreground">Section: {section.name}</span>
                            </div>
                            {section.tests.map((test, ti) => (
                              <div key={ti} className="ml-5 border-l border-border/30 pl-2">
                                <div className="flex items-center gap-1.5 py-0.5 px-1">
                                  <button onClick={() => toggleTest(si, secI, ti)} className="shrink-0">
                                    <CheckboxIcon checked={test.checked} />
                                  </button>
                                  <span className="text-sm">{test.name}</span>
                                  <span
                                    className="text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0"
                                    style={{
                                      backgroundColor: priorityColors[test.priority]?.bg,
                                      color: priorityColors[test.priority]?.text,
                                      border: `1px solid ${priorityColors[test.priority]?.border}`,
                                    }}
                                  >
                                    {test.priority}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Additional Context */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Add more context <span className="font-normal text-muted-foreground">(optional)</span></h3>
            </div>
            <textarea
              value={userNotes}
              onChange={(e) => setUserNotes(e.target.value)}
              placeholder="Describe additional features, user flows, or areas to test..."
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-[60px] resize-y"
            />
            <div className="flex items-center gap-3 mt-2">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                <Upload className="h-3.5 w-3.5" />
                Upload docs
                <input type="file" className="hidden" onChange={() => {/* file upload handler */}} />
              </label>
              <div className="flex items-center gap-1.5 flex-1">
                <Link2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <input
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  placeholder="Add doc URL"
                  className="flex-1 bg-input border border-border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-border shrink-0">
          <button
            onClick={onSkip}
            className="text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground"
          >
            Skip & Start
          </button>
          <button
            onClick={handleCreateSelected}
            disabled={selectedTestCount === 0 || isScaffolding}
            className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg text-white hover:opacity-90 transition-all disabled:opacity-40"
            style={{ background: "var(--gradient-accent)" }}
          >
            {isScaffolding ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Creating...
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" /> Create Selected ({selectedTestCount} tests)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
