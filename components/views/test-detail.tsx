"use client";

import { useState, useEffect } from "react";
import { Play, Eye, Save, Trash2, Sparkles, Loader2, Check, X, Clock } from "lucide-react";

type Props = {
  testCaseId: string;
  onRun: (targetType: string, targetId: string, headed?: boolean) => void;
  onDelete: () => void;
  onRefresh: () => void;
};

export function TestDetail({ testCaseId, onRun, onDelete, onRefresh }: Props) {
  const [tc, setTc] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editableCode, setEditableCode] = useState("");
  const [editingCode, setEditingCode] = useState(false);

  useEffect(() => {
    fetch(`/api/test-cases/${testCaseId}`).then((r) => r.json()).then((data) => {
      setTc(data);
      setEditableCode(data.generatedCode || "");
      setEditingCode(false);
    });
  }, [testCaseId]);

  if (!tc) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    const body: any = { name: tc.name, freeText: tc.freeText };
    if (editingCode) {
      body.generatedCode = editableCode;
      body.codeStatus = editableCode.trim() ? "ready" : "not_generated";
    }
    await fetch(`/api/test-cases/${testCaseId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    setEditingCode(false);
    onRefresh();
  };

  const generate = async () => {
    setGenerating(true);
    try {
      await fetch(`/api/test-cases/${testCaseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ freeText: tc.freeText }),
      });
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testCaseId }),
      });
      const data = await res.json();
      if (data.code) {
        setEditableCode(data.code);
        setTc({ ...tc, generatedCode: data.code, codeStatus: "ready" });
      } else if (data.error) {
        alert(`Generation failed: ${data.error}`);
      }
    } catch (err) {
      alert(`Generation failed: ${err}`);
    } finally {
      setGenerating(false);
      onRefresh();
    }
  };

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      passed: "bg-emerald-500/15 text-emerald-400",
      failed: "bg-red-500/15 text-red-400",
      running: "bg-blue-500/15 text-blue-400",
      error: "bg-orange-500/15 text-orange-400",
    };
    const icons: Record<string, any> = {
      passed: <Check className="h-3 w-3 mr-1" />,
      failed: <X className="h-3 w-3 mr-1" />,
      running: <Loader2 className="h-3 w-3 mr-1 animate-spin" />,
    };
    return (
      <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded-full ${styles[status] || "bg-zinc-500/15 text-zinc-400"}`}>
        {icons[status]}{status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  return (
    <div className="flex-1 flex overflow-hidden">
      <div className="flex-1 p-6 overflow-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{tc.name}</h2>
          <div className="flex gap-2">
            <button onClick={() => onRun("test", testCaseId)} className="flex items-center gap-1 text-sm px-3 py-1.5 border border-zinc-700 rounded-md hover:bg-zinc-800"><Play className="h-3.5 w-3.5" /> Run</button>
            <button onClick={() => onRun("test", testCaseId, true)} className="flex items-center gap-1 text-sm px-3 py-1.5 border border-zinc-700 rounded-md hover:bg-zinc-800"><Eye className="h-3.5 w-3.5" /> Watch</button>
            <button onClick={onDelete} className="p-1.5 rounded-md hover:bg-zinc-800 text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        {/* Free text editor */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Test Name</label>
            <input value={tc.name} onChange={(e) => setTc({ ...tc, name: e.target.value })} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-400">Test Description (free text)</label>
            <textarea value={tc.freeText} onChange={(e) => setTc({ ...tc, freeText: e.target.value })} placeholder="Click the 'New Order' button, fill in customer name 'John', select product from dropdown, verify total is calculated..." rows={4} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className="flex items-center gap-1 text-sm px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50">
              <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save"}
            </button>
            <button onClick={generate} disabled={generating || !tc.freeText.trim()} className="flex items-center gap-1 text-sm px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-md disabled:opacity-50">
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {tc.generatedCode ? "Regenerate" : "Generate"} Code
            </button>
          </div>
        </div>

        {/* Generated code */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-zinc-400">Generated Playwright Code</label>
            <div className="flex gap-2 items-center">
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">{tc.codeStatus}</span>
              {tc.generatedCode && (
                <button onClick={() => setEditingCode(!editingCode)} className="text-xs text-zinc-400 hover:text-zinc-300">
                  {editingCode ? "Cancel Edit" : "Edit"}
                </button>
              )}
            </div>
          </div>
          {editingCode ? (
            <textarea value={editableCode} onChange={(e) => setEditableCode(e.target.value)} rows={15} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-xs font-mono focus:outline-none focus:border-blue-500" />
          ) : tc.generatedCode ? (
            <pre className="text-xs font-mono bg-zinc-950 rounded-md p-4 overflow-auto max-h-96 text-zinc-300 whitespace-pre-wrap">{tc.generatedCode}</pre>
          ) : (
            <div className="text-sm text-zinc-500 p-4 text-center">No code generated yet. Write a test description and click &quot;Generate Code&quot;.</div>
          )}
        </div>
      </div>

      {/* Run history sidebar */}
      <div className="w-64 border-l border-zinc-800 p-4 overflow-auto">
        <h3 className="text-sm font-medium text-zinc-400 mb-3">Run History</h3>
        <div className="space-y-2">
          {tc.runs?.map((run: any) => (
            <div key={run.id} className="p-2 rounded-md bg-zinc-900 border border-zinc-800 space-y-1">
              <div className="flex items-center justify-between">
                {statusBadge(run.status)}
                <span className="text-xs text-zinc-500 flex items-center gap-0.5">
                  <Clock className="h-3 w-3" />
                  {new Date(run.startedAt).toLocaleTimeString()}
                </span>
              </div>
              {run.errorMessage && <p className="text-xs text-red-400 truncate">{run.errorMessage.slice(0, 100)}</p>}
            </div>
          ))}
          {(!tc.runs || tc.runs.length === 0) && <p className="text-xs text-zinc-500">No runs yet</p>}
        </div>
      </div>
    </div>
  );
}
