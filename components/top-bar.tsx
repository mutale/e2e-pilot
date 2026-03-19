"use client";

import { useState, useRef, useEffect } from "react";
import { FlaskConical, Settings, ChevronRight, Home, Sun, Moon, Menu, Cable, LogOut } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { signOut } from "next-auth/react";

export type Breadcrumb = {
  label: string;
  id: string;
  type: string;
};

type BridgeStatus = {
  valid: boolean;
  manifest?: { name: string; version: string };
} | null;

type Props = {
  breadcrumbs: Breadcrumb[];
  onNavigate: (id: string, type: string) => void;
  onHome: () => void;
  onOpenSettings: () => void;
  onToggleSidebar?: () => void;
  showHamburger?: boolean;
  bridgeStatus?: BridgeStatus;
  user?: { name?: string | null; email?: string | null; image?: string | null } | null;
  workspaceSwitcher?: React.ReactNode;
};

export function TopBar({ breadcrumbs, onNavigate, onHome, onOpenSettings, onToggleSidebar, showHamburger, bridgeStatus, user, workspaceSwitcher }: Props) {
  const { theme, toggle } = useTheme();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const userInitial = user?.name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "?";

  return (
    <header className="h-14 shrink-0 border-b border-border bg-card flex items-center justify-between px-3 sm:px-4 z-10">
      {/* Left: hamburger + logo + breadcrumbs */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        {showHamburger && (
          <button
            onClick={onToggleSidebar}
            className="p-1.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors md:hidden shrink-0"
            aria-label="Toggle sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <button
          onClick={onHome}
          className="flex items-center gap-2 shrink-0 hover:opacity-80 transition-opacity"
        >
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shadow-sm"
            style={{ background: "var(--gradient-accent)" }}
          >
            <FlaskConical className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="font-semibold text-sm hidden sm:inline">E2E Pilot</span>
        </button>

        {workspaceSwitcher && (
          <>
            <ChevronRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
            {workspaceSwitcher}
          </>
        )}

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
                  className={`text-sm truncate max-w-[140px] sm:max-w-[180px] transition-colors ${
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
          className="p-2.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        {bridgeStatus && (
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-md text-xs"
            style={bridgeStatus.valid
              ? { backgroundColor: "rgba(34,197,94,0.1)", color: "rgb(34,197,94)" }
              : { backgroundColor: "rgba(245,158,11,0.1)", color: "rgb(245,158,11)" }
            }
            title={bridgeStatus.valid
              ? `${bridgeStatus.manifest?.name} v${bridgeStatus.manifest?.version}`
              : "Bridge not connected"
            }
          >
            <Cable className="h-3 w-3" />
            <span>Bridge</span>
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: "currentColor" }} />
          </div>
        )}
        <button
          onClick={onOpenSettings}
          className="p-2.5 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Open settings"
        >
          <Settings className="h-4 w-4" />
        </button>
        {user && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium text-white ml-1 transition-opacity hover:opacity-80"
              style={{ background: "var(--gradient-accent)" }}
              aria-label="User menu"
            >
              {user.image ? (
                <img src={user.image} alt="" className="w-7 h-7 rounded-full object-cover" />
              ) : (
                userInitial
              )}
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-card border border-border rounded-lg shadow-lg z-50 py-1">
                <div className="px-3 py-2 border-b border-border">
                  {user.name && (
                    <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
                  )}
                  {user.email && (
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    signOut({ callbackUrl: "/auth/login" });
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
