"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Eye, EyeOff, LogOut, Moon, RefreshCcw, Save, Settings, Sparkles, Sun, X } from "lucide-react";
import { useSetDesignSystem } from "@/lib/designSystem/useDesignSystem";
import { SEMESTER_IDS } from "@/lib/social/schedule";
import type { Settings as AppSettings } from "@/store/settingsAtoms";

export interface UniCCSettingsOverlayProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  setSettings: (update: AppSettings | ((prev: AppSettings) => AppSettings)) => void;
  currSemesterID?: string;
  setCurrSemesterID?: (id: string) => void;
  handleLogin?: (semesterId?: string) => Promise<unknown>;
  setIsReloading?: (loading: boolean) => void;
  username?: string;
  password?: string;
  setPassword?: (creds: [string, string]) => void;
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

function formatSemesterLabel(id: string): string {
  const term = id.endsWith("01")
    ? "FALLSEM"
    : id.endsWith("05")
      ? "WINTERSEM"
      : id.endsWith("07")
        ? "SUMMERSEM"
        : "SEM";
  return id.length >= 8 ? `${term} ${id.slice(4, -4)}-${id.slice(6, -2)}` : id;
}

/**
 * Full-screen Settings overlay mirroring
 * `/home/sugeethjsa/GitHub/arya4930/UniCC/src/components/custom/header/SettingsPage.tsx`.
 */
export default function UniCCSettingsOverlay({
  open,
  onClose,
  settings,
  setSettings,
  currSemesterID = "",
  setCurrSemesterID,
  handleLogin,
  setIsReloading,
  username = "",
  password = "",
  setPassword,
  onReload,
  onOpenFullSettings,
  onLogout,
}: UniCCSettingsOverlayProps) {
  const { theme, setTheme } = useTheme();
  const setDesignSystem = useSetDesignSystem();

  const [selectedSemester, setSelectedSemester] = useState(currSemesterID);
  const [changeUsername, setChangeUsername] = useState(username);
  const [changePassword, setChangePassword] = useState(password);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setSelectedSemester(currSemesterID);
  }, [currSemesterID]);

  useEffect(() => {
    setChangeUsername(username);
    setChangePassword(password);
  }, [username, password]);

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
  const semesterOptions =
    SEMESTER_IDS.length > 0
      ? SEMESTER_IDS.map((s) => ({ id: s, label: formatSemesterLabel(s) }))
      : currSemesterID
        ? [{ id: currSemesterID, label: formatSemesterLabel(currSemesterID) }]
        : [];

  const handleSaveSemester = async () => {
    if (!selectedSemester || selectedSemester === currSemesterID) return;
    setIsReloading?.(true);
    onClose();
    await handleLogin?.(selectedSemester);
    setCurrSemesterID?.(selectedSemester);
  };

  const canSaveCreds =
    Boolean(setPassword) &&
    Boolean(changeUsername) &&
    Boolean(changePassword) &&
    (changeUsername !== username || changePassword !== password);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-y-auto overflow-x-hidden bg-background/95 p-4 sm:p-6 backdrop-blur-sm"
    >
      <div className="mb-6 flex w-full max-w-3xl items-center justify-between">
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

      <div className="w-full max-w-3xl divide-y divide-border-muted">
        {/* Select Semester */}
        <section className="space-y-3 pb-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-text-heading">Select Semester</h3>
            <button
              type="button"
              onClick={() => void handleSaveSemester()}
              disabled={!selectedSemester || selectedSemester === currSemesterID}
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:bg-surface-tertiary disabled:text-text-disabled"
            >
              <Save className="h-4 w-4" />
              Save
            </button>
          </div>
          <div
            role="radiogroup"
            aria-label="Select semester"
            className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2"
          >
            {semesterOptions.map((opt) => {
              const active = selectedSemester === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedSemester(opt.id)}
                  className={`min-w-0 truncate rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border-muted bg-surface text-text-primary hover:bg-surface-hover"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Change VTOP Credentials */}
        <section className="flex flex-wrap items-end justify-between gap-3 py-5">
          <div className="flex min-w-[240px] flex-1 flex-col gap-2.5">
            <label htmlFor="unicc-vtop-user" className="text-base font-semibold text-text-heading">
              Change VTOP Credentials <span className="text-xs font-normal text-text-muted">(Inside UniCC)</span>
            </label>
            <input
              id="unicc-vtop-user"
              type="text"
              value={changeUsername}
              onChange={(e) => setChangeUsername(e.target.value)}
              placeholder="Enter new username"
              className="w-full rounded-lg border border-border-muted bg-surface px-4 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={changePassword}
                onChange={(e) => setChangePassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full rounded-lg border border-border-muted bg-surface px-4 py-2 pr-11 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPassword?.([changeUsername, changePassword]);
            }}
            disabled={!canSaveCreds}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:bg-surface-tertiary disabled:text-text-disabled"
          >
            <Save className="h-4 w-4" />
            Save
          </button>
        </section>

        {/* Theme & Look */}
        <section className="space-y-4 py-5">
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-text-heading">Theme</h3>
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
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold text-text-heading">Look</h3>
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
          </div>
        </section>

        {/* Display toggles */}
        <section className="space-y-4 py-5">
          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span className="text-base font-semibold text-text-heading">Show Values Upto One Decimal Place</span>
            <input
              type="checkbox"
              checked={Boolean(settings?.decimalValues)}
              onChange={(e) => setSettings((prev) => ({ ...prev, decimalValues: e.target.checked }))}
              className="h-4 w-4 accent-blue-500"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="block text-base font-semibold text-text-heading">Calm Colors (UniCC palette)</span>
              <span className="block text-xs text-text-muted">
                Strips extra gradients, glows, and purple/neon accents to a quiet slate + blue palette.
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings?.calmPalette)}
              onChange={(e) => setSettings((prev) => ({ ...prev, calmPalette: e.target.checked }))}
              className="h-4 w-4 shrink-0 accent-blue-500"
            />
          </label>

          <div className="space-y-2">
            <span className="text-sm font-semibold text-text-heading">Target attendance</span>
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

        {/* Utilities */}
        <section className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-2">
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
        </section>

        {/* Log Out */}
        <section className="pt-5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </section>
      </div>
    </div>
  );
}
