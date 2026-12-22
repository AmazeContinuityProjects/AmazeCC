"use client";

import { CalendarCheck, ClipboardList, GraduationCap, Sparkles } from "lucide-react";
import BottomSheet from "./BottomSheet";
import { describeChange, type ChangeItem, type SyncChanges } from "@/lib/syncChanges";
import { TONE_ICON_TILE } from "@/lib/uiTokens";

const GROUPS: { id: string; label: string; kinds: ChangeItem["kind"][]; icon: typeof ClipboardList }[] = [
  { id: "marks", label: "Marks", kinds: ["mark", "markChanged"], icon: ClipboardList },
  { id: "attendance", label: "Attendance", kinds: ["attendance"], icon: CalendarCheck },
  { id: "grades", label: "Grades", kinds: ["grade", "cgpa"], icon: GraduationCap },
];

/** "2:41 pm" today, "Mon 2:41 pm" this week, else "12 Dec, 2:41 pm". */
export function syncTimeLabel(at: number, now = Date.now()): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }).toLowerCase();
  const sameDay = new Date(now).toDateString() === d.toDateString();
  if (sameDay) return `Today, ${time}`;
  if (now - at < 6 * 86_400_000) return `${d.toLocaleDateString(undefined, { weekday: "short" })}, ${time}`;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`;
}

/** Everything one sync changed, grouped: marks, attendance, grades. */
export default function WhatsNewSheet({
  title,
  at,
  changes,
  onClose,
}: {
  title: string;
  at: number;
  changes: SyncChanges | null;
  onClose: () => void;
}) {
  const items = changes?.items ?? [];
  return (
    <BottomSheet
      overlayId="whats-new"
      onClose={onClose}
      title="What's new"
      subtitle={`${title} · ${syncTimeLabel(at)}`}
      icon={<Sparkles className="h-4 w-4" />}
      accent={TONE_ICON_TILE.amber}
      maxWidth="max-w-md"
      closeLabel="Close what's new"
    >
      <div className="space-y-5 p-4 sm:p-5">
        {changes?.firstSync ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This was the first sync for this semester, so there is nothing to compare yet. Next time, new marks and
            attendance changes show up here.
          </p>
        ) : items.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Nothing changed since your last sync.</p>
        ) : (
          GROUPS.map((group) => {
            const rows = items.filter((i) => group.kinds.includes(i.kind));
            if (rows.length === 0) return null;
            const Icon = group.icon;
            return (
              <section key={group.id} className="space-y-2">
                <h3 className="flex items-center gap-2 font-outfit text-xs font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {group.label} ({rows.length})
                </h3>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/60 overflow-hidden rounded-[12px] border border-zinc-100 dark:border-zinc-800/60">
                  {rows.map((item, i) => {
                    const { title: t, detail } = describeChange(item);
                    const tone =
                      item.kind === "attendance" && item.absent > 0 && item.present === 0
                        ? "text-danger-foreground"
                        : item.kind === "markChanged"
                          ? "text-warning-foreground"
                          : "text-zinc-500 dark:text-zinc-400";
                    return (
                      <li key={`${group.id}-${i}`} className="bg-white dark:bg-zinc-900/80 px-3 py-2.5">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">{t}</p>
                        <p className={`text-xs ${tone}`}>{detail}</p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </BottomSheet>
  );
}
