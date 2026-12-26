"use client";

import { useMemo, useState } from "react";
import { GitCompareArrows } from "lucide-react";
import { SectionHeader } from "@/components/custom/shared/primitives";
import SelectField from "@/components/custom/shared/primitives/SelectField";
import { GRADE_FILL } from "@/lib/gradeTone";
import { compareTerms, defaultCompareTarget, type SemesterRow, type TermSide } from "@/lib/gradeHistory";

/** Thin, tinted trigger: the compare picker is a filter, not a hero control. */
const THIN_TRIGGER =
  "[&>button:first-child]:w-full [&>button:first-child]:border [&>button:first-child]:border-border-muted [&>button:first-child]:bg-secondary/25 [&>button:first-child]:shadow-none [&>button:first-child]:font-sans";

/**
 * Two terms side by side: GPA, how many courses, the average score and the
 * grade mix. The term being read on the page is on the left; the right one is
 * the previous term unless the student picks another.
 */
export default function TermCompare({ rows, activeId }: { rows: SemesterRow[]; activeId: string }) {
  const graded = useMemo(() => rows.filter((r) => r.courses.length > 0), [rows]);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const a = graded.find((r) => r.id === activeId);
  const fallback = defaultCompareTarget(rows, activeId);
  const b = graded.find((r) => r.id === pickedId && r.id !== activeId) ?? fallback;
  const cmp = useMemo(() => (a && b ? compareTerms(a, b) : null), [a, b]);
  if (!a || !b || !cmp) return null;

  const options = graded.filter((r) => r.id !== a.id).map((r) => ({ value: r.id, label: r.label }));
  const up = cmp.gpaDelta > 0;
  const down = cmp.gpaDelta < 0;

  return (
    <div className="space-y-3">
      <SectionHeader icon={GitCompareArrows} title="Compare terms" />
      <div className="rounded-[14px] border-2 border-border-ink bg-surface p-4 space-y-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="min-w-0 flex-1 truncate text-sm font-bold text-text-heading">{a.label}</span>
          <span className="shrink-0 font-mono text-xs uppercase text-text-muted">vs</span>
          <SelectField
            aria-label="Term to compare with"
            value={b.id}
            options={options}
            onChange={setPickedId}
            size="sm"
            className="min-w-0 flex-1"
            triggerClassName={THIN_TRIGGER}
          />
        </div>

        <p className="text-sm text-text-primary" data-private="cgpa">
          {cmp.gpaDelta === 0 ? (
            <>Same GPA as {b.label}.</>
          ) : (
            <>
              GPA{" "}
              <span className={`font-bold ${up ? "text-success-foreground" : down ? "text-danger-foreground" : ""}`}>
                {up ? "up" : "down"} {Math.abs(cmp.gpaDelta).toFixed(2)}
              </span>{" "}
              from {b.label}.
            </>
          )}
          {cmp.scoreDelta !== null && cmp.scoreDelta !== 0 ? (
            <>
              {" "}
              Average score {cmp.scoreDelta > 0 ? "up" : "down"} {Math.abs(cmp.scoreDelta).toFixed(1)}.
            </>
          ) : null}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <Side side={cmp.a} highlight />
          <Side side={cmp.b} />
        </div>
      </div>
    </div>
  );
}

function Side({ side, highlight = false }: { side: TermSide; highlight?: boolean }) {
  const total = side.mix.reduce((s, m) => s + m.count, 0);
  return (
    <div className={`min-w-0 rounded-[10px] p-3 space-y-2 ${highlight ? "bg-secondary/25" : "bg-surface-secondary"}`}>
      <p className="truncate font-mono text-xs uppercase text-text-muted">{side.label}</p>
      <p className="font-display text-2xl font-bold tabular-nums text-text-heading leading-none" data-private="cgpa">
        {side.gpa > 0 ? side.gpa.toFixed(2) : "—"}
      </p>
      <p className="text-xs text-text-muted">
        {side.courses} {side.courses === 1 ? "course" : "courses"}
        {side.avgScore > 0 ? ` · avg ${side.avgScore.toFixed(0)}` : ""}
      </p>
      {total > 0 ? (
        <>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-border-ink" aria-hidden="true">
            {side.mix.map((m) => (
              <span key={m.grade} className={GRADE_FILL[m.grade]} style={{ width: `${(m.count / total) * 100}%` }} />
            ))}
          </div>
          <p className="font-mono text-xs text-text-muted">
            {side.mix.map((m) => `${m.grade} ${m.count}`).join(" · ")}
          </p>
        </>
      ) : null}
    </div>
  );
}
