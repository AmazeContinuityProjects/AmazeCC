"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, GraduationCap, MapPin, UserRound } from "lucide-react";
import { effectiveClassStats, hasUsableClassStats, isEarlyEstimate } from "@/lib/gradeBoundaries";
import {
  courseLadder,
  courseTypeLabel,
  poolClassStats,
  type ClassStatEntry,
  type CourseGroup,
  type PredictorSemester,
} from "@/lib/predictorSemester";
import {
  InsightCarousel,
  ListRowText,
  ListShell,
  PageShell,
  SectionHeader,
  StatTile,
  ToneBadge,
  useCarousel,
  type InsightSlide,
} from "../shared/primitives";
import PredictorLadder from "./PredictorLadder";

/**
 * One course of the semester, opened from the catalog list.
 *
 * The course-wide figure pools every section's class statistics (each section
 * is its own curved class), while the section rows keep the individual class's
 * numbers. The ladder is the grader's own: relative for a theory course with
 * enough marks, absolute otherwise, and it says which one you are looking at.
 */
export default function SemesterCoursePage({
  course,
  byClass,
  semester,
  statsLoading = false,
  onBack,
}: {
  course: CourseGroup;
  byClass: Readonly<Record<string, ClassStatEntry>>;
  semester: PredictorSemester;
  /** Class statistics are still arriving: a missing entry is "unknown", not "no data". */
  statsLoading?: boolean;
  onBack: () => void;
}) {
  const [visibleSections, setVisibleSections] = useState(30);
  const pooled = useMemo(
    () => poolClassStats(course.sections.map((section) => byClass[section.classId])),
    [course, byClass],
  );
  const usable = hasUsableClassStats(pooled);
  const effective = effectiveClassStats(pooled);
  const boundaries = useMemo(() => courseLadder(pooled, course.type), [pooled, course.type]);

  const sectionsWithData = course.sections.filter((section) => {
    const entry = byClass[section.classId];
    return !!entry && entry.count > 0;
  }).length;

  const slides: InsightSlide[] = [
    {
      id: "sections",
      label: "Sections with data",
      value: `${sectionsWithData}/${course.sections.length}`,
      sub: `${course.sections.length} registration classes`,
      tone: "cyan",
    },
    {
      id: "s-cutoff",
      label: "S cutoff",
      value: `${boundaries[0]?.limit ?? "—"}`,
      sub: usable ? "mean + 1.5σ" : "fixed ladder",
      tone: "amber",
    },
    {
      id: "pass",
      label: "Pass floor",
      value: `${boundaries[5]?.limit ?? 50}`,
      sub: "lowest E mark",
      tone: "emerald",
    },
  ];
  const carousel = useCarousel(slides.length);

  return (
    <PageShell
      eyebrow={semester.shortLabel}
      title={course.code}
      subtitle={course.title || "Course title not listed"}
      onBack={onBack}
      actions={<ToneBadge tone="zinc">{courseTypeLabel(course.type) || "Type not listed"}</ToneBadge>}
      selectable
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatTile
          label="Class average"
          value={pooled ? `${pooled.mean.toFixed(1)}%` : "—"}
          sub={
            pooled
              ? `σ ${pooled.sd.toFixed(1)} · n=${pooled.count}`
              : statsLoading
                ? "Loading class stats…"
                : "No contributors yet"
          }
          tone="indigo"
          badge={usable ? (isEarlyEstimate(pooled) ? "Early" : "Curved") : undefined}
        />
        <InsightCarousel slides={slides} carousel={carousel} />
      </div>

      <section className="space-y-2">
        <SectionHeader
          icon={GraduationCap}
          title="Grade ladder"
          right={<ToneBadge tone={usable ? "amber" : "zinc"}>{usable ? "Class curve" : "Fixed bands"}</ToneBadge>}
        />
        <PredictorLadder boundaries={boundaries} stats={effective} />
        {!usable ? (
          <p className="flex items-start gap-2 px-1 text-xs font-medium text-pretty leading-relaxed text-amber-700 dark:text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
            <span>
              Fewer than 5 marks have synced across this course&apos;s classes, so the fixed ladder is shown. It
              switches to the class curve once the sample is large enough.
            </span>
          </p>
        ) : null}
      </section>

      <section className="space-y-2">
        <SectionHeader icon={UserRound} title="Registration sections" count={course.sections.length} />
        <ListShell>
          {course.sections.slice(0, visibleSections).map((section) => {
            const entry = byClass[section.classId];
            const hasData = !!entry && entry.count > 0;
            return (
              <div key={section.classId} className="w-full flex items-center gap-3 py-3 px-4 min-w-0">
                <ToneBadge tone="indigo" size="sm" className="shrink-0">
                  {section.slot || "Slot ?"}
                </ToneBadge>
                <ListRowText
                  title={section.faculty || "Faculty not listed"}
                  subtitle={
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      {section.room || "Room not listed"}
                      <span className="text-text-muted dark:text-zinc-500">· {section.classId}</span>
                    </span>
                  }
                />
                <span className="shrink-0">
                  {hasData ? (
                    <ToneBadge tone="emerald" size="sm">
                      μ {entry.mean.toFixed(0)} · n {entry.count}
                    </ToneBadge>
                  ) : statsLoading ? (
                    <ToneBadge tone="zinc" size="sm">
                      …
                    </ToneBadge>
                  ) : (
                    <ToneBadge tone="zinc" size="sm">
                      No data
                    </ToneBadge>
                  )}
                </span>
              </div>
            );
          })}
          {visibleSections < course.sections.length ? (
            <button
              type="button"
              onClick={() => setVisibleSections((limit) => limit + 30)}
              className="w-full py-3 px-4 text-xs font-black uppercase tracking-wider text-indigo-500 hover:text-indigo-400 cursor-pointer"
            >
              Show {Math.min(30, course.sections.length - visibleSections)} more sections
            </button>
          ) : null}
        </ListShell>
      </section>

      <p className="flex items-start gap-2 px-1 text-xs font-medium text-pretty leading-relaxed text-text-secondary dark:text-text-muted">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px text-amber-500" aria-hidden="true" />
        <span>
          Just a prediction. Class statistics come from marks students chose to sync, not from VIT&apos;s official
          results, and a course&apos;s sections are graded separately.
        </span>
      </p>
    </PageShell>
  );
}
