"use client";

import { useEffect, useRef } from "react";
import { SHEET_ENTER, SHEET_EXIT, useSheetDrag } from "@/lib/useSheetDrag";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { AnimatePresence, m } from "framer-motion";
import { ArrowLeft, Search, X } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Local sheet primitive for the App Library / Modules drawer, ported from
 * Anasarfeen123/AmazeCC's `BrandSheet` (drag-to-close via `useSheetDrag`,
 * `useFocusTrap`, `m.div` under `<LazyMotion>`, Escape-to-close) and styled
 * in AmazeCC's calm zinc surface tokens.
 */
export interface BrandSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
  children?: ReactNode;
  headerRight?: ReactNode;
  className?: string;
}

export function BrandSheet({
  open,
  onClose,
  title,
  subtitle,
  showBack,
  onBack,
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search modules",
  children,
  headerRight,
  className = "",
}: BrandSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const panel = panelRef.current;
      if (panel && panel.contains(document.activeElement)) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const { y, scrimOpacity, startDrag, dragProps } = useSheetDrag(onClose);

  return (
    <AnimatePresence>
      {open && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden
            className="fixed inset-0 z-[55] md:hidden"
          >
            <m.div className="absolute inset-0 bg-black/45" style={{ opacity: scrimOpacity }} />
          </m.div>
          <m.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: "100%" }}
            animate={{ y: 0, transition: SHEET_ENTER }}
            exit={{ y: "100%", transition: SHEET_EXIT }}
            {...dragProps}
            className={`fixed bottom-0 left-0 right-0 z-[60] flex h-[86dvh] max-h-[86dvh] flex-col overflow-hidden rounded-t-[2rem] border-t border-zinc-200/70 bg-gray-50/98 shadow-[0_-15px_40px_-15px_rgba(0,0,0,0.3)] md:hidden dark:border-zinc-800/80 dark:bg-black/98 ${className}`.trim()}
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)", y }}
          >
            {/* Grabber + header: drag down to close. */}
            <div className="shrink-0 cursor-grab touch-none active:cursor-grabbing" onPointerDown={startDrag}>
              <div className="flex w-full shrink-0 justify-center pt-3 pb-1" aria-hidden>
                <div className="h-1 w-12 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>

              <div className="shrink-0 border-b border-zinc-200/60 px-5 pb-4 pt-3 dark:border-zinc-800/60">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {showBack && (
                      <button
                        type="button"
                        onClick={onBack}
                        aria-label="Back"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                      </button>
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-black tracking-tight text-zinc-900 dark:text-white font-outfit">
                        {title}
                      </h2>
                      {subtitle && (
                        <p className="mt-0.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">{subtitle}</p>
                      )}
                    </div>
                  </div>
                  {headerRight}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-200/70 bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </button>
                </div>
              </div>
            </div>

            {onSearchChange && (
              <div className="shrink-0 border-b border-zinc-200/50 px-5 py-3 dark:border-zinc-800/50">
                <label className="flex min-h-11 items-center gap-2 rounded-xl border border-zinc-200/70 bg-white pl-3 pr-1.5 dark:border-zinc-800/80 dark:bg-zinc-900">
                  <Search className="h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden />
                  <input
                    type="text"
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    value={searchQuery || ""}
                    onChange={(e) => onSearchChange(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent py-2 text-sm text-zinc-900 outline-none focus-visible:outline-none placeholder:text-zinc-400 dark:text-white dark:placeholder:text-zinc-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange("")}
                      aria-label="Clear search"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </label>
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4 pb-36">
              {children}
            </div>
          </m.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default BrandSheet;
