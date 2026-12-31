"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { MoreHorizontal, X } from "lucide-react";
import BrandBackButton from "./BrandBackButton";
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
  /** Where the back button goes, shown on it ("Academics"). Defaults to "Back". */
  backLabel?: string;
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
  /** `wide`: desktop two-pane pages (max 80rem) that a 56rem column cramps. */
  width?: "default" | "wide" | "full";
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
  backLabel,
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
  const column = width === "full" ? "" : width === "wide" ? "max-w-7xl" : "max-w-4xl";
  const shell = `${SHELL_BASE} ${column} ${selectable ? "select-text" : "select-none"}`.replace(/\s+/g, " ").trim();
  const block = <TitleBlock eyebrow={eyebrow} title={title} subtitle={subtitle} wrap={wrap} />;
  // The quiet "Last synced …" line sits under the content; failures stay up top.
  const footer = syncedOps?.length ? <LastSynced ops={syncedOps} show="success" /> : null;
  // One element either way, so the inline layout's flex row keeps its shape.
  const titleBlock = syncedOps?.length ? (
    <div className="min-w-0 flex-1">
      {block}
      <LastSynced ops={syncedOps} show="failure" />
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
      <BrandBackButton onClick={onBack} label={backLabel} className="self-start" />
    ) : null;
  // Header actions overflow into "More" (team review: "define a primitive
  // for overflow menu; any action not pinned by code that overflows the
  // viewport goes to the overflow menu automatically").
  //
  // actions-above layout: measured. Every action is laid out once off-screen
  // to read its width; whatever fits beside Back stays inline, in order, and
  // the rest fold behind More, at any screen width. An action marked
  // `data-pinned` never folds. Inline layout (title and actions on one row):
  // the title needs the room, so phones keep the first action and fold the
  // rest when there are more than two, as before.
  const [moreOpen, setMoreOpen] = useState(false);
  const items = flattenActions(actions);
  const measured = layout === "actions-above";
  const fitRef = useRef<HTMLDivElement>(null);
  const clusterRef = useRef<HTMLDivElement>(null);
  // Each action's width, read while all of them are on screen.
  const widthsRef = useRef<number[]>([]);
  // Indices shown inline; null = all of them.
  const [shown, setShown] = useState<number[] | null>(null);
  const pinKey = items.map((it) => (isPinned(it) ? 1 : 0)).join("");
  const shapeKey = `${items.length}:${pinKey}`;
  // A different set of actions: show them all again so they can be measured.
  const [measuredShape, setMeasuredShape] = useState(shapeKey);
  if (measuredShape !== shapeKey) {
    setMeasuredShape(shapeKey);
    setShown(null);
  }
  useLayoutEffect(() => {
    if (!measured) return;
    const box = fitRef.current;
    if (!box) return;
    const compute = () => {
      const avail = box.clientWidth;
      setShown((prev) => {
        if (prev === null && clusterRef.current) {
          widthsRef.current = Array.from(clusterRef.current.children).map((c) => (c as HTMLElement).offsetWidth);
        }
        if (widthsRef.current.length !== items.length) return prev;
        const next = capForPhone(fitActions(widthsRef.current, avail, pinKey), items.length, pinKey, window.innerWidth);
        return sameList(prev, next) ? prev : next;
      });
    };
    compute();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(compute);
    ro.observe(box);
    return () => ro.disconnect();
  }, [measured, shapeKey, pinKey, items.length]);

  const hiddenIdx = measured
    ? shown
      ? items.map((_, i) => i).filter((i) => !shown.includes(i))
      : []
    : items.length > 2
      ? items.map((_, i) => i).slice(1)
      : [];
  const moreButton = (extra = "") => (
    <button
      type="button"
      onClick={() => setMoreOpen((v) => !v)}
      aria-expanded={moreOpen}
      aria-label={moreOpen ? "Close more actions" : `More actions (${hiddenIdx.length})`}
      title="More actions"
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border-2 border-border-ink bg-surface text-text-primary shadow-brutal-sm brutal-press cursor-pointer ${extra}`.trim()}
    >
      {moreOpen ? <X className="h-4 w-4" aria-hidden /> : <MoreHorizontal className="h-4 w-4" aria-hidden />}
    </button>
  );
  const cluster = !actions ? null : measured ? (
    <div ref={fitRef} className="flex min-w-0 flex-1 justify-end">
      <div ref={clusterRef} className={ACTION_CLUSTER}>
        {shown ? shown.map((i) => items[i]) : items}
        {hiddenIdx.length > 0 ? moreButton() : null}
      </div>
    </div>
  ) : hiddenIdx.length > 0 ? (
    <>
      <div className={`${ACTION_CLUSTER} hidden sm:flex`}>{items}</div>
      <div className={`${ACTION_CLUSTER} sm:hidden`}>
        {items[0]}
        {moreButton()}
      </div>
    </>
  ) : (
    <div className={ACTION_CLUSTER}>{items}</div>
  );
  const moreRow =
    hiddenIdx.length > 0 && moreOpen ? (
      <div
        className={`mb-4 flex flex-wrap items-start gap-2 rounded-[14px] border-2 border-border-ink bg-surface p-3 shadow-brutal-sm ${measured ? "" : "sm:hidden"}`.trim()}
        role="group"
        aria-label="More actions"
      >
        {/* Owner: a labelled button ("Circulars") overflowed the old 4-column
            grid and got its name printed twice. Labelled buttons sit as they
            are; only icon-only ones get a caption underneath. */}
        {hiddenIdx.map((i) =>
          hasVisibleText(items[i]) ? (
            <div key={i}>{items[i]}</div>
          ) : (
            <div key={i} className="flex w-16 flex-col items-center gap-1 text-center">
              {items[i]}
              <span className="line-clamp-2 text-xs leading-tight text-text-muted">{actionLabel(items[i])}</span>
            </div>
          ),
        )}
      </div>
    ) : null;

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
          {moreRow}
          {hideTitle ? null : titleBlock}
        </div>
        {children}
        {footer}
      </div>
    );
  }

  return (
    <div className={`${shell} ${className}`.trim()}>
      {/* One title line and one row of buttons: centre them on each other, and end
          the buttons where the cards below end. */}
      <div
        className={
          layout === "title-inline" && !wrap
            ? "flex items-center justify-between gap-3 pl-1"
            : `${HEADER_ROOT} ${ACTION_ROW}`
        }
      >
        {back}
        {hideTitle ? <span className="flex-1" /> : titleBlock}
        {cluster}
      </div>
      {moreRow ? <div className={HEADER_ROOT}>{moreRow}</div> : null}
      {children}
      {footer}
    </div>
  );
}

/** The action nodes as a flat list (fragments unwrapped, empty slots dropped). */
function flattenActions(actions: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  Children.forEach(actions, (child) => {
    if (child === null || child === undefined || child === false || child === "") return;
    if (isValidElement(child) && child.type === Fragment) {
      out.push(...flattenActions((child as ReactElement<{ children?: ReactNode }>).props.children));
    } else out.push(child);
  });
  return out.map((c, i) => (isValidElement(c) && c.key == null ? <Fragment key={i}>{c}</Fragment> : c));
}

/** A folded action's caption: its title or aria-label (IconButton sets both). */
function actionLabel(node: ReactNode): string {
  if (!isValidElement(node)) return "";
  const props = node.props as { title?: string; "aria-label"?: string; children?: ReactNode };
  if (props.title || props["aria-label"]) return String(props.title || props["aria-label"]);
  if (node.type === Fragment) return actionLabel(Children.toArray(props.children)[0]);
  return "";
}

/** Whether a button shows words of its own (then it needs no caption). */
export function hasVisibleText(node: ReactNode): boolean {
  if (typeof node === "string") return node.trim().length > 0;
  if (typeof node === "number") return true;
  if (Array.isArray(node)) return node.some(hasVisibleText);
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode; className?: string };
    if (typeof props.className === "string" && /\bsr-only\b/.test(props.className)) return false;
    return hasVisibleText(props.children);
  }
  return false;
}

/** An action the page marked `data-pinned`: it never folds into More. */
function isPinned(node: ReactNode): boolean {
  if (!isValidElement(node)) return false;
  const props = node.props as { children?: ReactNode; "data-pinned"?: unknown };
  if (props["data-pinned"]) return true;
  if (node.type === Fragment) return Children.toArray(props.children).some(isPinned);
  return false;
}

/**
 * Which actions stay inline, by index, given each one's width and the room
 * there is; null when they all fit. Pinned ones (pinKey "1") always stay; the
 * others fill what is left in order, leaving room for the More button.
 */
export function fitActions(widths: number[], avail: number, pinKey: string): number[] | null {
  const GAP = 8;
  const MORE = 44;
  const total = widths.reduce((a, b) => a + b, 0) + GAP * Math.max(0, widths.length - 1);
  if (avail <= 0 || total <= avail) return null;
  const keep = new Set<number>();
  let used = MORE;
  widths.forEach((w, i) => {
    if (pinKey[i] === "1") {
      keep.add(i);
      used += w + GAP;
    }
  });
  for (let i = 0; i < widths.length; i++) {
    if (keep.has(i)) continue;
    if (used + widths[i] + GAP > avail) break;
    keep.add(i);
    used += widths[i] + GAP;
  }
  return [...keep].sort((a, b) => a - b);
}

/** Phones show at most two actions beside More, so a header is not a button row. */
export function capForPhone(fit: number[] | null, count: number, pinKey: string, viewport: number): number[] | null {
  if (viewport >= 640 || count <= 3) return fit;
  const inline = fit ?? Array.from({ length: count }, (_, i) => i);
  const pinned = inline.filter((i) => pinKey[i] === "1");
  const rest = inline.filter((i) => pinKey[i] !== "1").slice(0, Math.max(0, 2 - pinned.length));
  return [...pinned, ...rest].sort((a, b) => a - b);
}

function sameList(a: number[] | null, b: number[] | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}
