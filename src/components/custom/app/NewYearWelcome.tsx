"use client";

/**
 * New Year, New AmazeCC — a one-shot welcome for returning users.
 *
 * Cinematic treatment (cinetic-studio): a single phrase driven through the
 * cuts. "New year" and "new AmazeCC" share one visual rule — the ink turns
 * ochre and the second line lifts off the first — so the headline itself
 * carries the change. No giant poster stack, no invented metrics: the copy
 * only claims what the product already does.
 *
 * Shows once per calendar year, only for existing sessions (isLoggedIn or
 * demoMode), only after the intro hero has handed control back. Dismissal
 * writes `ny2027-seen` so a returning user never sees it twice. Reduced
 * motion goes straight to the final frame.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";

const SEEN_KEY = "ny2027-seen";
const YEAR = 2027;

const easeOut = [0.22, 1, 0.36, 1] as const;

function NewYearWelcome({ onDismiss }: { onDismiss: () => void }) {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(prefersReducedMotion());
  }, []);

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, String(YEAR));
    } catch {
      // Storage unavailable — the screen still closes for this visit.
    }
    onDismiss();
  }, [onDismiss]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss]);

  const initial = reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 };
  const animate = { opacity: 1, y: 0 };
  const transition = reduced ? { duration: 0 } : { duration: 0.7, ease: easeOut };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`New year, new AmazeCC — ${YEAR}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.35 }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={dismiss}
    >
      <motion.div
        initial={initial}
        animate={animate}
        transition={{ ...transition, delay: reduced ? 0 : 0.1 }}
        onClick={(e) => e.stopPropagation()}
        className="brand-sidebar w-full max-w-md rounded-[24px] border-2 border-border-ink bg-surface p-6 shadow-brutal-md sm:p-8"
      >
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{YEAR}</p>
        <h2 className="mt-3 font-display text-4xl font-bold leading-[1.05] text-text-primary sm:text-5xl">
          New year,
          <motion.span
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12, color: "var(--text-primary)" }}
            animate={{ opacity: 1, y: 0, color: "var(--highlight)" }}
            transition={{ ...transition, delay: reduced ? 0 : 0.35 }}
            className="block"
          >
            new AmazeCC.
          </motion.span>
        </h2>
        <p className="mt-4 text-base leading-relaxed text-text-secondary">
          Same campus companion. Sharper, faster, and now in the look you asked for. Pick up where you left off.
        </p>
        <button
          type="button"
          autoFocus
          onClick={dismiss}
          className="mt-6 w-full min-h-12 rounded-[14px] border-2 border-border-ink bg-highlight px-5 py-3 text-base font-bold text-highlight-foreground shadow-brutal-sm transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          See you in {YEAR}
        </button>
      </motion.div>
    </motion.div>
  );
}

/**
 * Mount only when an existing session reaches the dashboard (the intro hero
 * has finished). First run / fresh sign-in never sees this.
 */
export default function NewYearGate({ enabled }: { enabled: boolean }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    try {
      if (localStorage.getItem(SEEN_KEY) === String(YEAR)) return;
    } catch {
      return;
    }
    setShow(true);
  }, [enabled]);

  return <AnimatePresence>{show && <NewYearWelcome onDismiss={() => setShow(false)} />}</AnimatePresence>;
}
