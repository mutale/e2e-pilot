"use client"

import { useState } from "react"
import {
  X,
  CheckCircle2,
  XCircle,
  Copy,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from "lucide-react"

type BridgeStatus = {
  valid: boolean
  path: string
  error?: string
  manifest?: { name: string; version: string }
}

type Props = {
  onClose: () => void
  onComplete: () => void
}

const STEPS = ["Check Path", "Load Extension", "Verify"]

function StepperBar({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-0 px-6 pt-5 pb-2">
      {STEPS.map((label, i) => (
        <div key={label} className="flex items-center">
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold border-2 transition-colors ${
                i < current
                  ? "bg-primary border-primary text-primary-foreground"
                  : i === current
                    ? "border-primary text-primary bg-transparent"
                    : "border-border text-muted-foreground bg-transparent"
              }`}
            >
              {i < current ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
            </div>
            <span
              className={`text-[10px] ${
                i <= current ? "text-foreground font-medium" : "text-muted-foreground"
              }`}
            >
              {label}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div
              className={`w-16 h-0.5 mx-1 mt-[-14px] ${
                i < current ? "bg-primary" : "bg-border"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  )
}

export function BridgeWizard({ onClose, onComplete }: Props) {
  const [step, setStep] = useState(0)
  const [extensionPath, setExtensionPath] = useState("")
  const [status, setStatus] = useState<BridgeStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  const checkStatus = async () => {
    setChecking(true)
    setStatus(null)
    try {
      const res = await fetch("/api/bridge/status")
      const data = await res.json()
      setStatus(data)
      if (!extensionPath && data.path) {
        setExtensionPath(data.path)
      }
    } catch {
      setStatus({ valid: false, path: "", error: "Failed to check bridge status" })
    }
    setChecking(false)
  }

  const savePathAndCheck = async () => {
    setChecking(true)
    setStatus(null)
    try {
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultExtensionPath: extensionPath }),
      })
      const res = await fetch("/api/bridge/status")
      const data = await res.json()
      setStatus(data)
    } catch {
      setStatus({ valid: false, path: extensionPath, error: "Failed to check bridge status" })
    }
    setChecking(false)
  }

  const handleCopyPath = async () => {
    const pathToCopy = status?.path || extensionPath
    if (pathToCopy) {
      await navigator.clipboard.writeText(pathToCopy)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleSaveAndClose = async () => {
    setSaving(true)
    if (extensionPath) {
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultExtensionPath: extensionPath }),
      })
    }
    setSaving(false)
    onComplete()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-lg mx-0 md:mx-4 bg-card border border-border rounded-t-xl md:rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">Bridge Extension Setup</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        <StepperBar current={step} />

        {/* Content */}
        <div className="p-5 min-h-[260px]">
          {step === 0 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                The bridge extension enables cross-iframe communication for testing. Check that
                the extension directory exists and contains a valid manifest.
              </p>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">
                  Extension Path
                </label>
                <input
                  value={extensionPath}
                  onChange={(e) => setExtensionPath(e.target.value)}
                  placeholder="../iframe-bridge-extension"
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <p className="text-[10px] text-muted-foreground mt-1">
                  Relative to the project root, or an absolute path.
                </p>
              </div>
              <button
                onClick={extensionPath ? savePathAndCheck : checkStatus}
                disabled={checking}
                className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {checking ? "Checking..." : "Check"}
              </button>
              {status && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-lg border text-sm ${
                    status.valid
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                      : "bg-red-500/10 border-red-500/20 text-red-400"
                  }`}
                >
                  {status.valid ? (
                    <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    {status.valid ? (
                      <p>
                        Found <span className="font-medium">{status.manifest?.name}</span>{" "}
                        v{status.manifest?.version}
                      </p>
                    ) : (
                      <p>{status.error}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground mt-0.5 break-all">
                      {status.path}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Load the unpacked extension into Chrome so it can inject into pages during test
                runs.
              </p>
              <ol className="space-y-3 text-sm">
                <li className="flex gap-3">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-secondary text-foreground flex items-center justify-center text-xs font-semibold">
                    1
                  </span>
                  <span>
                    Open Chrome and navigate to{" "}
                    <code className="text-xs bg-secondary px-1.5 py-0.5 rounded font-mono">
                      chrome://extensions
                    </code>
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-secondary text-foreground flex items-center justify-center text-xs font-semibold">
                    2
                  </span>
                  <span>Enable &quot;Developer mode&quot; (toggle in the top right)</span>
                </li>
                <li className="flex gap-3">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-secondary text-foreground flex items-center justify-center text-xs font-semibold">
                    3
                  </span>
                  <span>Click &quot;Load unpacked&quot;</span>
                </li>
                <li className="flex gap-3">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-secondary text-foreground flex items-center justify-center text-xs font-semibold">
                    4
                  </span>
                  <span className="min-w-0">
                    Select the extension directory:
                    <span className="block text-xs font-mono text-muted-foreground break-all mt-1">
                      {status?.path || extensionPath || "(path not set)"}
                    </span>
                  </span>
                </li>
              </ol>
              <button
                onClick={handleCopyPath}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
              >
                <Copy className="h-3 w-3" />
                {copied ? "Copied!" : "Copy Path"}
              </button>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <ExternalLink className="h-3 w-3" />
                <span>
                  Paste{" "}
                  <code className="bg-secondary px-1 py-0.5 rounded font-mono">
                    chrome://extensions
                  </code>{" "}
                  into your browser address bar
                </span>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Verify that the extension is correctly installed and ready to go.
              </p>
              <button
                onClick={checkStatus}
                disabled={checking}
                className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {checking ? "Verifying..." : "Verify Again"}
              </button>
              {status?.valid && (
                <div className="flex items-center gap-3 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <ShieldCheck className="h-8 w-8 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-emerald-400">Bridge Ready</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {status.manifest?.name} v{status.manifest?.version}
                    </p>
                  </div>
                </div>
              )}
              {status && !status.valid && (
                <div className="flex items-start gap-2 p-3 rounded-lg border bg-red-500/10 border-red-500/20 text-sm text-red-400">
                  <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <p>{status.error}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Go back to check your path, or make sure the extension is at the expected
                      location.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-border">
          <div>
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="text-sm px-3 py-1.5 rounded-lg bg-secondary hover:bg-accent transition-colors"
            >
              Cancel
            </button>
            {step < 2 ? (
              <button
                onClick={() => setStep(step + 1)}
                className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                onClick={handleSaveAndClose}
                disabled={saving}
                className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg text-white hover:opacity-90 transition-all disabled:opacity-40"
                style={{ background: "var(--gradient-accent)" }}
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {saving ? "Saving..." : "Save & Close"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
