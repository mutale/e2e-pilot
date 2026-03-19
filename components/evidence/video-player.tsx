"use client";

import { useRef, useState } from "react";
import { Download, Maximize, Video } from "lucide-react";

type Props = {
  src: string;
  label: string;
};

const SPEEDS = [0.5, 1, 1.5, 2] as const;

export function VideoPlayer({ src, label }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [speed, setSpeed] = useState<number>(1);

  const changeSpeed = (s: number) => {
    setSpeed(s);
    if (videoRef.current) {
      videoRef.current.playbackRate = s;
    }
  };

  const toggleFullscreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen();
      }
    }
  };

  return (
    <div className="rounded-lg border border-border overflow-hidden bg-secondary/30">
      <div className="flex items-center justify-between px-3 py-1.5 bg-secondary/50 border-b border-border">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium truncate">
          <Video className="h-3 w-3 shrink-0" />
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {/* Speed controls */}
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => changeSpeed(s)}
              className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                speed === s
                  ? "bg-primary text-primary-foreground font-medium"
                  : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {s}x
            </button>
          ))}
          <div className="w-px h-3 bg-border mx-0.5" />
          <button
            onClick={toggleFullscreen}
            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            title="Fullscreen"
          >
            <Maximize className="h-3 w-3" />
          </button>
          <a
            href={src}
            download={label || "video"}
            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            title="Download"
          >
            <Download className="h-3 w-3" />
          </a>
        </div>
      </div>
      <video
        ref={videoRef}
        src={src}
        controls
        className="w-full max-h-48"
        onLoadedMetadata={() => {
          if (videoRef.current) videoRef.current.playbackRate = speed;
        }}
      />
    </div>
  );
}
