"use client";

import { useMemo, useState } from "react";
import { Award, CalendarRange, Gauge, TrendingUp } from "lucide-react";
import { cn } from "@amazecontinuityprojects/amazeui";
import {
  EmptyPanel,
  ListRowText,
  ListShell,
  MiniBar,
  PageShell,
  SectionHeader,
  StatTile,
  ToneBadge,
} from "../shared/primitives";
import { LIST_ROW, TEXT_BLOCK } from "@/lib/uiTokens";
import {
  GRADE_BAR,
  averageByType,
  bestTerm,
  gradeDistribution,
  latestSemester,
  semesterRows,
} from "@/lib/gradeHistory";
import TermCompare from "./TermCompare";
import type { GradeResultsMap } from "@/types/data/allgrades";

/** Score bars (out of 100): mint 80+, ochre 65+, coral below. */
function scoreBarTone(pct: number): string {
  return pct >= 80 ? "bg-mint" : pct >= 65 ? "bg-ochre" : "bg-coral";
}

/** How the grades moved: GPA per semester, two semesters side by side, and the spread. */
export default function GradeInsights({
  data,
  onBack,
}: {
  data: { grades?: GradeResultsMap } | null;
  onBack?: () => void;
}) {
  const rows = useMemo(() => semesterRows(data?.grades), [data]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = useMemo(() => rows.find((r) => r.id === activeId) ?? latestSemester(rows), [rows, activeId]);
  const best = useMemo(() => bestTerm(rows), [rows]);
  const allCourses = useMemo(() => rows.flatMap((r) => r.courses), [rows]);
  const distribution = useMemo(() => gradeDistribution(allCourses), [allCourses]);
  const byType = useMemo(() => averageByType(allCourses), [allCourses]);

  return (
    <PageShell
      syncedOps={["all-grades"]}
      title="Grade insights"
      subtitle="Compare semesters and see how your grades are spread."
      wrap
      selectable
      onBack={onBack}
    >
      {rows.length === 0 ? (
        <EmptyPanel variant="dashed" title="No grades yet" />
      ) : (
        <div className="space-y-6">
          <div className="summary-row grid grid-cols-2 gap-3 sm:gap-4">
            <StatTile
              label="Best term"
              value={best ? best.gpa.toFixed(2) : "—"}
              tone="emerald"
              privacyCategory="cgpa"
              sub={best ? best.label : "No GPA published yet"}
            />
            <StatTile
              label="Terms recorded"
              value={rows.filter((r) => r.courses.length > 0).length}
              tone="indigo"
              sub={(() => {
                const n = rows.reduce((acc, r) => acc + r.courses.length, 0);
                return `${n} ${n === 1 ? "course" : "courses"} graded`;
              })()}
            />
          </div>

          <div className="space-y-3">
            <SectionHeader icon={TrendingUp} title="Across terms" count={rows.length} />
            <ListShell>
              {rows.map((r) => {
                const isActive = r.id === active?.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveId(r.id)}
                    aria-pressed={isActive}
                    className={cn(`${LIST_ROW} cursor-pointer`, isActive && "bg-surface-secondary")}
                  >
                    <span
                      className={cn(
                        "w-24 shrink-0 text-xs font-bold truncate",
                        isActive ? "text-text-heading" : "text-text-muted",
                      )}
                    >
                      {r.label}
                    </span>
                    <span className={TEXT_BLOCK}>
                      <MiniBar pct={(r.gpa / 10) * 100} tone={gpaBarTone(r.gpa)} />
                    </span>
                    <span
                      data-private="cgpa"
                      className="shrink-0 font-mono text-sm font-bold tracking-tight leading-none w-12 text-right text-text-heading"
                    >
                      {r.gpa > 0 ? r.gpa.toFixed(2) : "—"}
                    </span>
                  </button>
                );
              })}
            </ListShell>
          </div>

          {active ? <TermCompare rows={rows} activeId={active.id} /> : null}

          <div className="space-y-3">
            <SectionHeader
              icon={Award}
              title="Grade distribution"
              count={distribution.reduce((s, r) => s + r.count, 0)}
            />
            <p className="px-1 -mt-1 text-xs leading-relaxed text-text-muted font-medium">
              Every graded course, all terms. Ungraded ones are left out.
            </p>
            {distribution.length === 0 ? (
              <EmptyPanel variant="dashed" title="No letter grades published yet" />
            ) : (
              <ListShell>
                {distribution.map((d) => (
                  <div key={d.grade} className={LIST_ROW}>
                    <span className="w-14 shrink-0">
                      <ToneBadge tone={d.tone}>{d.grade}</ToneBadge>
                    </span>
                    <span className="min-w-0 flex-1">
                      <MiniBar pct={d.share} tone={GRADE_BAR[d.grade] ?? "bg-border-muted"} />
                    </span>
                    <span className="shrink-0 text-sm font-bold font-mono text-text-primary w-10 text-right">
                      {d.count}
                    </span>
                    <span className="shrink-0 text-xs font-bold text-text-muted w-12 text-right">
                      {d.share.toFixed(0)}%
                    </span>
                  </div>
                ))}
              </ListShell>
            )}
          </div>

          <div className="space-y-3">
            <SectionHeader icon={Gauge} title="Theory against lab" count={byType.length} />
            <p className="px-1 -mt-1 text-xs leading-relaxed text-text-muted font-medium">
              Average score of your theory and lab courses, side by side.
            </p>
            {byType.length === 0 ? (
              <EmptyPanel variant="dashed" title="No scored courses to compare" />
            ) : (
              <ListShell>
                {byType.map((t) => (
                  <div key={t.type} className={LIST_ROW}>
                    <ListRowText title={t.type} subtitle={`${t.count} course${t.count === 1 ? "" : "s"}`} />
                    <span className="w-20 shrink-0">
                      <MiniBar pct={t.avg} tone={scoreBarTone(t.avg)} />
                    </span>
                    <span className="shrink-0 text-sm font-bold font-mono text-text-primary w-12 text-right">
                      {t.avg.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </ListShell>
            )}
          </div>

          <div className="space-y-3">
            <SectionHeader icon={CalendarRange} title="Score by term" count={rows.length} />
            <ListShell>
              {rows.map((r) => (
                <div key={r.id} className={LIST_ROW}>
                  <span className="w-24 shrink-0 text-xs font-bold text-text-muted truncate">{r.label}</span>
                  <span className="min-w-0 flex-1">
                    <MiniBar pct={r.avgScore} tone={scoreBarTone(r.avgScore)} />
                  </span>
                  <span className="shrink-0 text-sm font-bold font-mono text-text-primary w-12 text-right">
                    {r.scored.length > 0 ? `${r.avgScore.toFixed(1)}%` : "—"}
                  </span>
                </div>
              ))}
            </ListShell>
          </div>
        </div>
      )}
    </PageShell>
  );
}

/** Brand fills, same in every theme: mint 9+, ochre 8+, coral below. */
function gpaBarTone(gpa: number): string {
  if (gpa <= 0) return "bg-surface-tertiary";
  if (gpa >= 9) return "bg-mint";
  if (gpa >= 8) return "bg-ochre";
  return "bg-coral";
}
