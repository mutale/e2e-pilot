"use client";

import { FlaskConical, Settings, ChevronRight, Home, Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/theme-provider";

export type Breadcrumb = {
  label: string;
  id: string;
  type: string;
};

type Props = {
  breadcrumbs: Breadcrumb[];
  onNavigate: (id: string, type: string) => void;
  onHome: () => void;
  onOpenSettings: () => void;
};

export function TopBar({ breadcrumbs, onNavigate, onHome, onOpenSettings }: Props) {
  const { theme, toggle } = useTheme();

  return (
    <header className="h-12 shrink-0 border-b border-border bg-card flex items-center justify-between px-4 z-10">
      {/* Left: logo + breadcrumbs */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <button
          onClick={onHome}
          className="flex items-center gap-2 shrink-0 hover:opacity-80 transition-opacity"
        >
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center"
            style={{ background: "var(--gradient-accent)" }}
          >
            <FlaskConical className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="font-semibold text-sm hidden sm:inline">E2E Pilot</span>
        </button>

        {breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 min-w-0 overflow-hidden ml-1">
            <button
              onClick={onHome}
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
            {breadcrumbs.map((crumb, i) => (
              <div key={crumb.id} className="flex items-center gap-1 min-w-0">
                <ChevronRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                <button
                  onClick={() => onNavigate(crumb.id, crumb.type)}
                  className={`text-sm truncate max-w-[120px] sm:max-w-[180px] transition-colors ${
                    i === breadcrumbs.length - 1
                      ? "text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {crumb.label}
                </button>
              </div>
            ))}
          </nav>
        )}
      </div>

      {/* Right: theme toggle + settings */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={toggle}
          className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <button
          onClick={onOpenSettings}
          className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Open settings"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
