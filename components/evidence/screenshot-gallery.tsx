"use client";

import { useState, useEffect, useCallback } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Download,
  Image,
} from "lucide-react";

type Artifact = {
  id: string;
  runId: string;
  label: string;
};

type Props = {
  artifacts: Artifact[];
};

export function ScreenshotGallery({ artifacts }: Props) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);

  const isOpen = lightboxIndex !== null;
  const current = isOpen ? artifacts[lightboxIndex!] : null;

  const open = (index: number) => {
    setLightboxIndex(index);
    setZoom(1);
  };

  const close = () => {
    setLightboxIndex(null);
    setZoom(1);
  };

  const prev = useCallback(() => {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex - 1 + artifacts.length) % artifacts.length);
    setZoom(1);
  }, [lightboxIndex, artifacts.length]);

  const next = useCallback(() => {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex + 1) % artifacts.length);
    setZoom(1);
  }, [lightboxIndex, artifacts.length]);

  const zoomIn = () => setZoom((z) => Math.min(z + 0.25, 4));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.25));

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      if (e.deltaY < 0) zoomIn();
      else zoomOut();
    },
    [],
  );

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, prev, next]);

  if (artifacts.length === 0) return null;

  const getUrl = (a: Artifact) => `/api/runs/${a.runId}/artifacts/${a.id}/file`;

  return (
    <>
      <div className="space-y-1">
        <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
          <Image className="h-3 w-3" /> Screenshots
        </div>
        <div className="flex gap-2 flex-wrap">
          {artifacts.map((a, i) => (
            <button
              key={a.id}
              onClick={() => open(i)}
              className="rounded border border-border overflow-hidden hover:ring-2 hover:ring-ring transition-all"
              title={a.label}
            >
              <img
                src={getUrl(a)}
                alt={a.label}
                className="h-16 w-auto object-cover"
              />
            </button>
          ))}
        </div>
      </div>

      {isOpen && current && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
          onClick={close}
        >
          {/* Top bar */}
          <div
            className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-white/70 text-sm">
              {lightboxIndex! + 1} of {artifacts.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={zoomOut}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="text-white/70 text-xs min-w-[3rem] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={zoomIn}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <a
                href={getUrl(current)}
                download={current.label || "screenshot.png"}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Download"
                onClick={(e) => e.stopPropagation()}
              >
                <Download className="h-4 w-4" />
              </a>
              <button
                onClick={close}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Navigation arrows */}
          {artifacts.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  prev();
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-10"
                title="Previous"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  next();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-10"
                title="Next"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {/* Image */}
          <div
            className="flex items-center justify-center overflow-auto max-h-[85vh] max-w-[90vw]"
            onClick={(e) => e.stopPropagation()}
            onWheel={handleWheel}
          >
            <img
              src={getUrl(current)}
              alt={current.label}
              className="rounded-lg shadow-2xl transition-transform duration-150"
              style={{ transform: `scale(${zoom})`, transformOrigin: "center" }}
            />
          </div>
        </div>
      )}
    </>
  );
}
