"use client";

import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import TitleBlock from "./TitleBlock";
import LastSynced from "../LastSynced";

/**
 * Page shell + page header.
 *
 * Every "real" page in the app opens with the same chrome: a max-width column
 * with a fixed vertical rhythm, a small eyebrow above a heavy title, an
 * optional session/subtitle line, and a cluster of icon actions with an
 * optional back button. That chrome used to be copy-pasted per page (nine
 * copies of the shell string alone), so it lives here now.
 *
 * The line block itself is `TitleBlock`; this owns the column, the action row
 * and the two header arrangements. Surface tokens live in `@/lib/uiTokens`.
 */

const SHELL_BASE = "w-full mx-auto space-y-6 pt-3 sm:pt-5 md:pb-8 animate-in fade-in duration-300 text-left";

const HEADER_ROOT = "px-1";
const ACTION_ROW = "flex items-start justify-between gap-3";
const ACTION_CLUSTER = "flex items-center gap-2 pt-0.5 shrink-0";

export type PageHeaderLayout =
  /** Back + actions on their own row, title block underneath (curriculum). */
  | "actions-above"
  /** Title block and actions sharing one row (mobile home). */
  | "title-inline";

export interface PageShellProps {
  /** Small kicker above the title, e.g. "Academics" or "Attendance · On-Duty". */
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Icon buttons / ghost actions. Kept on one shrink-0 cluster. */
  actions?: ReactNode;
  /**
   * Renders a back button to the left of the action cluster. Omit to render
   * the cluster flush right.
   */
  onBack?: () => void;
  /** Custom leading element (e.g. AmazeCC Logo) to render instead of BackButton. */
  leading?: ReactNode;
  layout?: PageHeaderLayout;
  /**
   * Let the title wrap instead of truncating. For pages whose title is user
   * data (an event name, a course title) rather than a fixed noun, a one-line
   * ellipsis throws away the thing the reader came for.
   */
  wrap?: boolean;
  /**
   * Most pages block text selection (`select-none`) because they are dense
   * stat surfaces. Set this on pages that were not doing that, so adopting the
   * shell does not quietly make their copy unselectable.
   */
  selectable?: boolean;
  /**
   * Sync ops whose data this page shows. Adds an "Updated 5 min ago" line
   * under the title (see lib/syncTimes.ts).
   */
  syncedOps?: readonly string[];
  /**
   * `default` keeps the app's 4xl reading column. `full` drops the cap for
   * standalone routes that own the whole viewport (the grade predictor page).
   */
  width?: "default" | "full";
  /**
   * Drop the kicker/title/subtitle block, keeping only the action row. For
   * standalone shells whose header is a logo plus controls (Friend Finder's
   * `standaloneLogo` shape).
   */
  hideTitle?: boolean;
  /** Extra classes merged onto the shell (the app sets `text-center` globally). */
  className?: string;
  children: ReactNode;
}

export default function PageShell({
  eyebrow,
  title,
  subtitle,
  actions,
  onBack,
  leading,
  layout = "actions-above",
  wrap = false,
  selectable = false,
  syncedOps,
  width = "default",
  hideTitle = false,
  className = "",
  children,
}: PageShellProps) {
  const column = width === "full" ? "" : "max-w-4xl";
  const shell = `${SHELL_BASE} ${column} ${selectable ? "select-text" : "select-none"}`.replace(/\s+/g, " ").trim();
  const block = <TitleBlock eyebrow={eyebrow} title={title} subtitle={subtitle} wrap={wrap} />;
  // One element either way, so the inline layout's flex row keeps its shape.
  const titleBlock = syncedOps?.length ? (
    <div className="min-w-0 flex-1">
      {block}
      <LastSynced ops={syncedOps} />
    </div>
  ) : (
    block
  );

  // Back is always far left, the action cluster always far right and
  // shrink-0, so a long title can truncate but never squeeze a button.
  const back =
    leading !== undefined ? (
      leading
    ) : onBack ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onBack}
        className="self-start gap-1.5"
        aria-label="Back"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back</span>
      </Button>
    ) : null;
  const cluster = actions ? <div className={ACTION_CLUSTER}>{actions}</div> : null;

  if (layout === "actions-above") {
    return (
      <div className={`${shell} ${className}`.trim()}>
        <div className={HEADER_ROOT}>
          {leading !== undefined || onBack || actions ? (
            <div className={`${ACTION_ROW} mb-4 sm:mb-5`}>
              {back ? back : <span />}
              {cluster}
            </div>
          ) : null}
          {hideTitle ? null : titleBlock}
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className={`${shell} ${className}`.trim()}>
      <div className={`${HEADER_ROOT} ${ACTION_ROW}`}>
        {back}
        {hideTitle ? <span className="flex-1" /> : titleBlock}
        {cluster}
      </div>
      {children}
    </div>
  );
}
