"use client";

import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Position = "top" | "bottom" | "left" | "right";

type TooltipProps = {
  content: ReactNode;
  position?: Position;
  delay?: number;
  children: ReactNode;
};

const ARROW_SIZE = 5;
const GAP = 6;

export function Tooltip({
  content,
  position = "top",
  delay = 300,
  children,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tooltip = tooltipRef.current;
    if (!trigger || !tooltip) return;

    const rect = trigger.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    let top = 0;
    let left = 0;

    switch (position) {
      case "top":
        top = rect.top + scrollY - tipRect.height - GAP;
        left = rect.left + scrollX + rect.width / 2 - tipRect.width / 2;
        break;
      case "bottom":
        top = rect.bottom + scrollY + GAP;
        left = rect.left + scrollX + rect.width / 2 - tipRect.width / 2;
        break;
      case "left":
        top = rect.top + scrollY + rect.height / 2 - tipRect.height / 2;
        left = rect.left + scrollX - tipRect.width - GAP;
        break;
      case "right":
        top = rect.top + scrollY + rect.height / 2 - tipRect.height / 2;
        left = rect.right + scrollX + GAP;
        break;
    }

    // Clamp to viewport
    const pad = 8;
    left = Math.max(pad, Math.min(left, window.innerWidth + scrollX - tipRect.width - pad));
    top = Math.max(pad, top);

    setCoords({ top, left });
  }, [position]);

  const show = useCallback(() => {
    timerRef.current = setTimeout(() => {
      setVisible(true);
    }, delay);
  }, [delay]);

  const hide = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setVisible(false);
  }, []);

  // Update position once the tooltip is rendered and visible
  useEffect(() => {
    if (visible) {
      // Use rAF to ensure the tooltip element has been painted
      const raf = requestAnimationFrame(updatePosition);
      return () => cancelAnimationFrame(raf);
    }
  }, [visible, updatePosition]);

  const arrowStyle: React.CSSProperties = {
    position: "absolute",
    width: 0,
    height: 0,
    borderStyle: "solid",
    borderWidth: ARROW_SIZE,
  };

  switch (position) {
    case "top":
      arrowStyle.bottom = -ARROW_SIZE * 2;
      arrowStyle.left = "50%";
      arrowStyle.transform = "translateX(-50%)";
      arrowStyle.borderColor = "var(--popover) transparent transparent transparent";
      break;
    case "bottom":
      arrowStyle.top = -ARROW_SIZE * 2;
      arrowStyle.left = "50%";
      arrowStyle.transform = "translateX(-50%)";
      arrowStyle.borderColor = "transparent transparent var(--popover) transparent";
      break;
    case "left":
      arrowStyle.right = -ARROW_SIZE * 2;
      arrowStyle.top = "50%";
      arrowStyle.transform = "translateY(-50%)";
      arrowStyle.borderColor = "transparent transparent transparent var(--popover)";
      break;
    case "right":
      arrowStyle.left = -ARROW_SIZE * 2;
      arrowStyle.top = "50%";
      arrowStyle.transform = "translateY(-50%)";
      arrowStyle.borderColor = "transparent var(--popover) transparent transparent";
      break;
  }

  const slideOrigin: Record<Position, string> = {
    top: "translateY(4px)",
    bottom: "translateY(-4px)",
    left: "translateX(4px)",
    right: "translateX(-4px)",
  };

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex"
      >
        {children}
      </span>
      {mounted &&
        visible &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            style={{
              position: "absolute",
              top: coords.top,
              left: coords.left,
              zIndex: 9999,
              maxWidth: 220,
              wordWrap: "break-word",
              pointerEvents: "none",
              animation: "tooltip-fade-in 0.15s ease-out forwards",
              ["--slide-from" as string]: slideOrigin[position],
            }}
            className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-popover-foreground shadow-lg"
          >
            <span style={{ fontSize: 11, lineHeight: "1.4" }}>{content}</span>
            <span style={arrowStyle} />
            <style>{`
              @keyframes tooltip-fade-in {
                from {
                  opacity: 0;
                  transform: var(--slide-from);
                }
                to {
                  opacity: 1;
                  transform: translate(0);
                }
              }
            `}</style>
          </div>,
          document.body
        )}
    </>
  );
}
