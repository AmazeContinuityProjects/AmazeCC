"use client";

/**
 * The App Library portal. Navigation/search items come from the unified
 * module registry (`src/lib/navigation/registry.tsx`) so they stay in sync
 * with other surfaces (sidebar, command palette).
 */

import { moduleTone } from "@/lib/uiTokens";
import { memo, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import SelectField from "../shared/primitives/SelectField";
import { DEFAULT_SEMESTER_ID } from "@/store";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { Bug, ChevronRight, ExternalLink, Home, Moon, Pin, Sun } from "lucide-react";
import { useSetAtom } from "jotai";
import { feedbackModalCategoryAtom, isFeedbackModalOpenAtom } from "@/store/uiAtoms";
import { BrandSheet as AppLibrary } from "../shared/primitives/BrandSheet";
import { acquireBodyScrollLock } from "@/lib/bodyScrollLock";
import { useOverlayBack } from "@/lib/overlayStack";
import config from "../../../../config.json";
import {
  activateEntry,
  getMenu,
  getModuleRegistry,
  getPinId,
  quickPinTabs,
  type ModuleEntry,
  type NavContext,
} from "@/lib/navigation/registry";
import { shownPins, useShownFeatures } from "@/lib/featureSwitches";
import { useDesignSystemId, useFeatureDecisions } from "@/lib/designSystem/useDesignSystem";
import { isNavEntryEnabled } from "@/lib/navigation/navGating";

const AppLibraryPortalNeo = memo(
  ({
    open,
    onClose,
    settings,
    setSettings,
    selectTab,
    setActiveAttendanceSubTab,
    setActiveToolsSubTab,
    setActiveSubTab,
    setHostelActiveSubTab,
    setActiveMoreSubTab,
    setActiveProfileSubTab,
    handleLogOutRequest,
    handleReloadRequest,
    isHosteller,
    residentialStatus,
    theme,
    handleThemeChange,
    openCommandPalette,
    tabIcons,
    togglePin,
  }: any) => {
    void setSettings;
    void openCommandPalette;
    void tabIcons;

    const [librarySearchQuery, setLibrarySearchQuery] = useState("");
    const [editingPins, setEditingPins] = useState(false);
    const [pendingSemester, setPendingSemester] = useState<string | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
      setMounted(true);
    }, []);

    useEffect(() => {
      if (!open) {
        setLibrarySearchQuery("");
        setEditingPins(false);
        return;
      }
      return acquireBodyScrollLock();
    }, [open]);

    useOverlayBack("app-library", open, onClose);
    const setFeedbackOpen = useSetAtom(isFeedbackModalOpenAtom);
    const setFeedbackCategory = useSetAtom(feedbackModalCategoryAtom);
    // Close this sheet first, so the report's screenshot shows the page.
    const reportProblem = () => {
      onClose();
      setFeedbackCategory("bug");
      window.setTimeout(() => setFeedbackOpen(true), 350);
    };

    const shownFeatures = useShownFeatures();
    const ctx = useMemo<NavContext>(
      () => ({
        selectTab,
        setActiveSubTab,
        setActiveAttendanceSubTab,
        setActiveToolsSubTab,
        setHostelActiveSubTab,
        setActiveMoreSubTab,
        setActiveProfileSubTab,
        handleLogOutRequest,
        isHosteller,
        residentialStatus,
        shownFeatures,
      }),
      [
        selectTab,
        setActiveSubTab,
        setActiveAttendanceSubTab,
        setActiveToolsSubTab,
        setHostelActiveSubTab,
        setActiveMoreSubTab,
        setActiveProfileSubTab,
        handleLogOutRequest,
        isHosteller,
        residentialStatus,
        shownFeatures,
      ],
    );

    const registry = useMemo(() => getModuleRegistry(ctx), [ctx]);
    const designSystemId = useDesignSystemId();
    const featureDecisions = useFeatureDecisions();
    const navEnabled = (id: string) => isNavEntryEnabled(id, designSystemId, featureDecisions);

    const runEntry = (entry: ModuleEntry) => {
      activateEntry(entry, ctx);
      onClose();
    };

    const groups = useMemo(
      () =>
        getMenu(ctx)
          .map((group) => ({ ...group, items: group.items.filter((e) => navEnabled(e.id)) }))
          .filter((group) => group.items.length > 0),
      [ctx, designSystemId, featureDecisions],
    );

    // Search also finds the pages left out of the menu.
    const searchItems = useMemo(
      () => registry.filter((e) => e.surfaces.appLibrarySearch && navEnabled(e.id)),
      [registry, designSystemId, featureDecisions],
    );

    const pinnedIds: string[] = shownPins(settings?.pinnedNavTabs ?? [], shownFeatures);
    const pinChoices = shownPins(quickPinTabs, shownFeatures);
    const pinSlotsLeft = Math.max(0, 4 - pinnedIds.length);
    const pinLimitText =
      pinSlotsLeft === 0
        ? "4 of 4 pins used — unpin one first"
        : `${pinSlotsLeft} slot${pinSlotsLeft === 1 ? "" : "s"} left`;

    const filteredSearchItems = useMemo(() => {
      if (!librarySearchQuery) return [];
      const q = librarySearchQuery.toLowerCase();
      return searchItems.filter((item) => {
        if (item.label.toLowerCase().includes(q)) return true;
        return (item.keywords ?? []).some((k) => k.toLowerCase().includes(q));
      });
    }, [librarySearchQuery, searchItems]);

    // Launcher tile (phone home-screen style): colour icon + short label.
    // Colours come from MODULE_TONE so a module looks the same everywhere.
    // Pins are chosen in Settings.
    // Panel tint per group (Modules sheet redesign, 2026-11-28).
    const GROUP_TINT: Record<string, string> = {
      attendance: "#f9bc60",
      academics: "#7ec8c0",
      campus: "#f4a259",
      account: "#abd1c6",
    };
    const renderItemCard = (item: ModuleEntry) => {
      const Icon = item.icon || Home;
      const label = item.label;
      const tone = moduleTone(item.pinId ?? item.id, "teal");
      const external = item.target.kind === "external";
      const pinId = getPinId(item);
      const isPinned = pinId ? pinnedIds.includes(pinId) : false;
      const atLimit = !isPinned && pinnedIds.length >= 4;
      return (
        <div key={item.id} className="group/tile relative flex min-w-0 flex-col items-center">
          <button
            type="button"
            onClick={() => runEntry(item)}
            className="flex w-full min-w-0 flex-col items-center gap-1.5 rounded-[12px] px-0.5 py-1 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
            aria-label={external ? `${label} (opens in a new tab)` : label}
          >
            <span
              className={`relative flex h-14 w-14 items-center justify-center rounded-[16px] border-2 dark:border !border-border-ink shadow-brutal-sm transition-transform duration-150 group-hover/tile:-translate-y-0.5 group-active/tile:translate-y-0.5 ${tone}`}
            >
              <Icon className="h-6 w-6 stroke-[2.2]" aria-hidden />
              {external ? (
                <ExternalLink
                  className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-border-ink bg-surface p-0.5 text-text-muted"
                  aria-hidden
                />
              ) : null}
            </span>
            <span className="line-clamp-2 w-full text-xs font-semibold leading-tight text-text-heading">{label}</span>
          </button>
          {editingPins && pinId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePin(pinId);
              }}
              className={`absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-border-ink shadow-brutal-sm transition-all cursor-pointer ${
                isPinned
                  ? "bg-secondary text-secondary-foreground"
                  : atLimit
                    ? "bg-surface text-text-muted/40"
                    : "bg-surface text-text-muted hover:text-text-primary"
              }`}
              title={isPinned ? "Unpin from bottom bar" : atLimit ? pinLimitText : "Pin to bottom bar"}
              aria-label={isPinned ? `Unpin ${label}` : atLimit ? pinLimitText : `Pin ${label} to bottom bar`}
            >
              <Pin className={`h-2.5 w-2.5 ${isPinned ? "fill-current" : ""}`} />
            </button>
          ) : null}
        </div>
      );
    };

    if (!mounted) return null;

    return createPortal(
      <AppLibrary
        open={open}
        onClose={onClose}
        className="modules-sheet"
        title="More"
        subtitle="Open any part of AmazeCC"
        showBack={false}
        searchQuery={librarySearchQuery}
        onSearchChange={setLibrarySearchQuery}
        headerRight={
          // Theme at the top of the sheet (user: it was at the very bottom,
          // under every module). Icon-only to fit beside the title.
          <div
            role="group"
            aria-label="Theme"
            className="flex shrink-0 gap-0.5 rounded-[10px] border-2 border-border-ink bg-surface p-0.5"
          >
            {(["light", "dark"] as const).map((t) => {
              const Icon = t === "light" ? Sun : Moon;
              const on = theme === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={(e) => handleThemeChange(t, e)}
                  aria-pressed={on}
                  aria-label={`${t[0].toUpperCase()}${t.slice(1)} theme`}
                  title={`${t[0].toUpperCase()}${t.slice(1)} theme`}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-[7px] border-2 transition-colors cursor-pointer ${
                    on
                      ? "border-border-ink bg-secondary text-secondary-foreground"
                      : "border-transparent text-text-muted hover:text-text-primary"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              );
            })}
          </div>
        }
      >
        {!librarySearchQuery && (
          // Full-width field with its label above (user: the selector was "too
          // short", a size="auto" text pill squeezed into the row).
          // No separate "Semester" label: the field shows the semester itself
          // (owner: the sheet was too cluttered).
          <div className="mb-3">
            <SelectField
              value={settings.currSemesterID || DEFAULT_SEMESTER_ID}
              // Switching reloads everything, so ask first (critique #26).
              onChange={(val) => {
                if (val !== (settings.currSemesterID || "")) setPendingSemester(val);
              }}
              options={[...config.semesterIDs].reverse().map((semId: string) => ({
                value: semId,
                label: formatSemesterName(semId),
              }))}
              searchable={false}
              role="group"
              aria-label="Current semester"
              size="md"
              className="w-full sm:w-full"
              // Owner: a little more padding and a yellowish semester name.
              // warning-foreground is ochre on dark and deep amber on light
              // (ochre text on paper fails contrast).
              triggerClassName="[&>button:first-child]:h-12 [&>button:first-child]:px-4 [&>button:first-child_span]:font-bold [&>button:first-child_span]:text-warning-foreground"
            />
            {pendingSemester ? (
              <div
                role="alertdialog"
                aria-label="Switch semester"
                className="mt-2 rounded-[12px] border-2 border-border-ink bg-highlight p-3 text-highlight-foreground"
              >
                <p className="text-sm font-bold">
                  Switch to {formatSemesterName(pendingSemester)}? This reloads your data.
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = pendingSemester;
                      setPendingSemester(null);
                      handleReloadRequest(next);
                    }}
                    className="inline-flex min-h-10 items-center rounded-[8px] border-2 border-obsidian bg-teal px-4 font-mono text-xs font-bold uppercase tracking-[0.06em] text-cream cursor-pointer"
                  >
                    Switch
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingSemester(null)}
                    className="inline-flex min-h-10 items-center rounded-[8px] border-2 border-obsidian bg-cream px-4 font-mono text-xs font-bold uppercase tracking-[0.06em] text-obsidian cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {librarySearchQuery ? (
          filteredSearchItems.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-semibold text-text-muted">No modules found matching "{librarySearchQuery}"</p>
            </div>
          ) : (
            <div className="space-y-2">
              <h3 className="px-1 font-title text-base font-extrabold text-text-heading">Results</h3>
              <div className="grid grid-cols-4 gap-x-1 gap-y-4 sm:grid-cols-6">
                {filteredSearchItems.map((item) => renderItemCard(item))}
              </div>
            </div>
          )
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              // Each group is its own tinted panel with a strong edge, so the
              // Modules sheet reads differently from ordinary list pages
              // (owner: "more different, better visibility, more diverse").
              <div
                key={group.id}
                className="modules-group space-y-2.5 rounded-[16px] border-[1.5px] p-3"
                style={{ "--g": GROUP_TINT[group.id] ?? "var(--secondary)" } as React.CSSProperties}
              >
                <h3 className="modules-group-title flex items-center gap-2 px-0.5 font-title text-[15px] font-extrabold text-text-heading">
                  <span
                    aria-hidden
                    className="h-3.5 w-3.5 rounded-full border-2 border-border-ink"
                    style={{ backgroundColor: GROUP_TINT[group.id] ?? "var(--surface-secondary)" }}
                  />
                  {group.label}
                </h3>
                <div className="grid grid-cols-4 gap-x-1 gap-y-4 sm:grid-cols-6">
                  {group.items.map((item) => renderItemCard(item))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!librarySearchQuery && (
          <div className="space-y-3 rounded-[16px] border-2 border-border-ink bg-surface-secondary p-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="px-0.5 text-xs font-semibold uppercase tracking-wide text-text-muted">Quick pins</h4>
              <span className="text-xs font-bold text-text-muted">{pinLimitText}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(editingPins ? pinChoices : pinChoices.filter((tab) => pinnedIds.includes(tab.id))).map((tab) => {
                const isPinned = pinnedIds.includes(tab.id);
                const atLimit = !isPinned && pinnedIds.length >= 4;
                return (
                  <button
                    key={tab.id}
                    onClick={() => togglePin(tab.id)}
                    className={`relative hit-expand flex items-center gap-1 rounded-[10px] border-2 px-3 py-1.5 text-sm font-semibold transition-all cursor-pointer select-none ${
                      isPinned
                        ? "border-border-ink bg-secondary text-secondary-foreground shadow-brutal-sm"
                        : atLimit
                          ? "border-border-ink bg-surface text-text-muted/40"
                          : "border-border-ink bg-surface text-text-muted hover:text-text-primary"
                    }`}
                    title={isPinned ? "Unpin from bottom bar" : atLimit ? pinLimitText : "Pin to bottom bar"}
                  >
                    {isPinned ? "✓ " : "+ "}
                    {tab.label}
                  </button>
                );
              })}
              {pinnedIds.length === 0 && !editingPins && (
                <span className="text-sm font-medium text-text-muted">No pins yet</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditingPins((value) => !value)}
              aria-expanded={editingPins}
              className="relative hit-expand flex items-center gap-1 py-1 text-sm font-bold text-info hover:underline cursor-pointer"
            >
              {editingPins ? "Done editing pins" : "Edit pins"}
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${editingPins ? "rotate-90" : ""}`} />
            </button>
          </div>
        )}

        {!librarySearchQuery && (
          <button
            type="button"
            onClick={reportProblem}
            className="mt-6 flex min-h-11 w-full items-center gap-3 rounded-[12px] border border-border-muted bg-surface-secondary px-4 text-left cursor-pointer hover:bg-surface-hover"
          >
            <Bug className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
            <span className="flex-1 text-sm font-semibold text-text-heading">Report a problem</span>
            <span className="text-xs text-text-muted">with a screenshot</span>
          </button>
        )}
      </AppLibrary>,
      document.body,
    );
  },
);

AppLibraryPortalNeo.displayName = "AppLibraryPortalNeo";
export default AppLibraryPortalNeo;
