"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { LogOut, Moon, RefreshCcw, Settings, Sparkles, Sun, X } from "lucide-react";
import { useSetDesignSystem } from "@/lib/designSystem/useDesignSystem";
import type { Settings as AppSettings } from "@/store/settingsAtoms";

export interface UniCCSettingsOverlayProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  setSettings: (update: AppSettings | ((prev: AppSettings) => AppSettings)) => void;
  onReload: () => void;
  onOpenFullSettings: () => void;
  onLogout: () => void;
}

const THEME_OPTIONS = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "midnight", label: "Midnight", Icon: Sparkles },
] as const;

const LOOK_OPTIONS = [
  { id: "classic", label: "Classic" },
  { id: "neobrutalism", label: "Anas" },
  { id: "minimalist", label: "UniCC" },
] as const;

const TARGET_OPTIONS = [75, 80, 85, 90] as const;

/**
 * Simplified full-screen Settings overlay for the UniCC shell, mirroring
 * `/home/sugeethjsa/GitHub/arya4930/UniCC/src/components/custom/header/SettingsPage.tsx`.
 */
export default function UniCCSettingsOverlay({
  open,
  onClose,
  settings,
  setSettings,
  onReload,
  onOpenFullSettings,
  onLogout,
}: UniCCSettingsOverlayProps) {
  const { theme, setTheme } = useTheme();
  const setDesignSystem = useSetDesignSystem();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeTheme = theme === "light" || theme === "midnight" ? theme : "dark";
  const currentTarget = Number(settings?.targetAttendance ?? 75);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-y-auto bg-background/95 p-6 backdrop-blur-sm"
    >
      <div className="mb-6 flex w-full max-w-2xl items-center justify-between">
        <h2 className="text-2xl font-semibold text-text-heading">Settings</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-hover"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="w-full max-w-2xl space-y-5">
        {/* Theme picker (Light / Dark midnight-blue / Midnight AMOLED) */}
        <section className="unicc-stat-card space-y-3 p-5">
          <h3 className="text-sm font-semibold text-text-heading">Theme</h3>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map(({ id, label, Icon }) => {
              const active = activeTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(id)}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Interface / Look picker */}
        <section className="unicc-stat-card space-y-3 p-5">
          <h3 className="text-sm font-semibold text-text-heading">Look</h3>
          <div className="grid grid-cols-3 gap-2">
            {LOOK_OPTIONS.map(({ id, label }) => {
              const active = id === "minimalist";
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setDesignSystem(id);
                    onClose();
                  }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Display preferences */}
        <section className="unicc-stat-card space-y-4 p-5">
          <h3 className="text-sm font-semibold text-text-heading">Display</h3>

          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span className="text-sm text-text-primary">Show decimal attendance values</span>
            <input
              type="checkbox"
              checked={Boolean(settings?.decimalValues)}
              onChange={(e) => setSettings((prev) => ({ ...prev, decimalValues: e.target.checked }))}
              className="h-4 w-4 accent-blue-500"
            />
          </label>

          <div className="space-y-2">
            <span className="text-sm text-text-primary">Target attendance</span>
            <div className="grid grid-cols-4 gap-2">
              {TARGET_OPTIONS.map((pct) => {
                const active = currentTarget === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSettings((prev) => ({ ...prev, targetAttendance: pct }))}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-secondary text-text-secondary hover:bg-surface-hover"
                    }`}
                  >
                    {pct}%
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onReload();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90"
          >
            <RefreshCcw className="h-4 w-4" />
            Reload Data
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border-muted bg-surface-secondary px-4 py-2.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-hover"
          >
            <Settings className="h-4 w-4" />
            All Settings
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>
      </div>
    </div>
  );
}
