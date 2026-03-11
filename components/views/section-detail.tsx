"use client";

import { useState, useEffect, useRef } from "react";
import { Play, Save, Trash2, FlaskConical, Check, X, Circle, Upload } from "lucide-react";

type Props = {
  sectionId: string;
  onRun: (targetType: string, targetId: string) => void;
  onDelete: () => void;
  onRefresh: () => void;
  onSelect: (id: string, type: string) => void;
};

export function SectionDetail({ sectionId, onRun, onDelete, onRefresh, onSelect }: Props) {
  const [section, setSection] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/sections/${sectionId}`).then((r) => r.json()).then(setSection);
  }, [sectionId]);

  if (!section) return <div className="flex-1 flex items-center justify-center text-zinc-500">Loading...</div>;

  const save = async () => {
    setSaving(true);
    await fetch(`/api/sections/${sectionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: section.name, description: section.description }),
    });
    setSaving(false);
    onRefresh();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("sectionId", sectionId);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.error) {
        alert(`Upload failed: ${data.error}`);
      } else {
        alert(data.message);
        const updated = await fetch(`/api/sections/${sectionId}`).then((r) => r.json());
        setSection(updated);
        onRefresh();
      }
    } catch (err) {
      alert(`Upload failed: ${err}`);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case "passed": return <Check className="h-3 w-3 text-emerald-400" />;
      case "failed": case "error": return <X className="h-3 w-3 text-red-400" />;
      default: return <Circle className="h-3 w-3 text-zinc-500" />;
    }
  };

  return (
    <div className="flex-1 p-6 overflow-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Section: {section.name}</h2>
        <div className="flex gap-2">
          <button onClick={() => onRun("section", sectionId)} className="flex items-center gap-1 text-sm px-3 py-1.5 border border-zinc-700 rounded-md hover:bg-zinc-800"><Play className="h-3.5 w-3.5" /> Run All</button>
          <button onClick={onDelete} className="p-1.5 rounded-md hover:bg-zinc-800 text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Name</label>
          <input value={section.name} onChange={(e) => setSection({ ...section, name: e.target.value })} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-400">Description</label>
          <textarea value={section.description} onChange={(e) => setSection({ ...section, description: e.target.value })} placeholder="Describe what this section tests..." rows={2} className="w-full bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
        </div>
        <button onClick={save} disabled={saving} className="flex items-center gap-1 text-sm px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save"}
        </button>
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-zinc-400">Test Cases</h3>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1 text-xs px-2 py-1 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-50"
          >
            <Upload className="h-3 w-3" /> {uploading ? "Uploading..." : "Upload Doc"}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.docx,.xlsx,.xls,.pptx,.csv"
          className="hidden"
          onChange={handleFileUpload}
        />
        <div className="space-y-1">
          {section.testCases?.map((tc: any) => (
            <div key={tc.id} className="flex items-center gap-2 p-2 rounded-md hover:bg-zinc-900 cursor-pointer" onClick={() => onSelect(tc.id, "test")}>
              {statusIcon(tc.runs?.[0]?.status || tc.codeStatus)}
              <FlaskConical className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-sm flex-1">{tc.name}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                {tc.codeStatus === "ready" ? "Ready" : tc.codeStatus === "not_generated" ? "No code" : tc.codeStatus}
              </span>
            </div>
          ))}
          {(!section.testCases || section.testCases.length === 0) && (
            <p className="text-sm text-zinc-500 p-2">No test cases yet. Use the + button in the sidebar to add one.</p>
          )}
        </div>
      </div>
    </div>
  );
}
