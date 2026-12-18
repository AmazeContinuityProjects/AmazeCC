"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, GraduationCap, Layers } from "lucide-react";
import SearchInput from "@/components/custom/shared/SearchInput";
import {
  chunkClassIds,
  courseTypeLabel,
  poolClassStats,
  type CourseGroup,
  type PredictorSemester,
} from "@/lib/predictorSemester";
import {
  EmptyPanel,
  GhostButton,
  ListShell,
  ListRowText,
  ListSkeleton,
  MiniBar,
  SectionHeader,
  ToneBadge,
} from "../shared/primitives";
import SemesterCoursePage from "./SemesterCoursePage";
import { useSemesterCatalog } from "./useSemesterCatalog";
import { useSemesterStats } from "./useSemesterStats";

const PAGE_STEP = 40;

/**
 * Every course of one semester with its pooled class statistics.
 *
 * The list is the scanning surface: filter by type, search code/title/faculty,
 * and only rows whose classes have synced marks carry a μ/n pill. Opening a
 * course hands to `SemesterCoursePage`; the catalog's loaded statistics go
 * with it so the detail never re-fetches.
 */
export default function SemesterCatalogTab({ semester }: { semester: PredictorSemester }) {
  const { catalog, isLoading, error, reload } = useSemesterCatalog(semester.ffcsId);
  const chunks = useMemo(() => chunkClassIds(catalog?.classIds ?? []), [catalog]);
  const stats = useSemesterStats(chunks, semester.vtopId);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [dataOnly, setDataOnly] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const courses = catalog?.courses ?? [];
  const types = useMemo(() => {
    const seen = new Map<string, number>();
    for (const course of courses) seen.set(course.type, (seen.get(course.type) ?? 0) + 1);
    return [...seen.entries()].filter(([type]) => type).sort((a, b) => b[1] - a[1]);
  }, [courses]);

  /** Pooled stats per course, computed once per stats update. */
  const pooledByCode = useMemo(() => {
    const map = new Map<string, ReturnType<typeof poolClassStats>>();
    for (const course of courses) {
      map.set(course.code, poolClassStats(course.sections.map((section) => stats.byClass[section.classId])));
    }
    return map;
  }, [courses, stats.byClass]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return courses.filter((course) => {
      if (typeFilter && course.type !== typeFilter) return false;
      const pooled = pooledByCode.get(course.code);
      if (dataOnly && !(pooled && pooled.count > 0)) return false;
      if (!needle) return true;
      return (
        course.code.toLowerCase().includes(needle) ||
        course.title.toLowerCase().includes(needle) ||
        course.sections.some((section) => section.faculty.toLowerCase().includes(needle))
      );
    });
  }, [courses, query, typeFilter, dataOnly, pooledByCode]);

  const selected = selectedCode ? courses.find((course) => course.code === selectedCode) : undefined;
  if (selected) {
    return (
      <SemesterCoursePage
        course={selected}
        byClass={stats.byClass}
        semester={semester}
        statsLoading={stats.isFetching}
        onBack={() => setSelectedCode(null)}
      />
    );
  }

  const progress = stats.totalChunks === 0 ? 0 : (stats.doneChunks / stats.totalChunks) * 100;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4">
      <div className="space-y-2">
        <SearchInput
          placeholder="Search course code, title or faculty…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setVisibleLimit(PAGE_STEP);
          }}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={typeFilter === null}
            onClick={() => setTypeFilter(null)}
            className={`text-xs font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer active:scale-[0.97] ${
              typeFilter === null
                ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-500"
                : "bg-surface border-border-strong text-muted-foreground hover:text-text-heading"
            }`}
          >
            All types
          </button>
          {types.map(([type, count]) => (
            <button
              key={type}
              type="button"
              aria-pressed={typeFilter === type}
              onClick={() => {
                setTypeFilter(typeFilter === type ? null : type);
                setVisibleLimit(PAGE_STEP);
              }}
              className={`text-xs font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer active:scale-[0.97] ${
                typeFilter === type
                  ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-500"
                  : "bg-surface border-border-strong text-muted-foreground hover:text-text-heading"
              }`}
            >
              {courseTypeLabel(type) || "Unclassified"} <span className="opacity-60">{count}</span>
            </button>
          ))}
          <button
            type="button"
            aria-pressed={dataOnly}
            onClick={() => {
              setDataOnly((value) => !value);
              setVisibleLimit(PAGE_STEP);
            }}
            className={`text-xs font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer active:scale-[0.97] ${
              dataOnly
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                : "bg-surface border-border-strong text-muted-foreground hover:text-text-heading"
            }`}
          >
            Has class data
          </button>
        </div>
      </div>

      <div className="px-1 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs font-bold text-text-secondary dark:text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {catalog ? `${catalog.sectionCount.toLocaleString()} sections` : "Loading catalog…"} · class stats{" "}
            {stats.doneChunks}/{stats.totalChunks}
          </span>
          {stats.failedChunks > 0 ? (
            <GhostButton onClick={stats.retry} title="Retry the class statistics that failed">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              Retry {stats.failedChunks}
            </GhostButton>
          ) : null}
        </div>
        <MiniBar pct={progress} tone="bg-indigo-500" />
      </div>

      {isLoading && !catalog ? (
        <ListSkeleton rows={6} />
      ) : error ? (
        <EmptyPanel
          icon={<AlertTriangle className="w-5 h-5" />}
          title="The course list did not load"
          description={error}
          action={
            <GhostButton onClick={reload}>
              <ChevronRight className="w-3.5 h-3.5" />
              Try again
            </GhostButton>
          }
        />
      ) : (
        <section className="space-y-2">
          <SectionHeader
            icon={GraduationCap}
            title="Courses"
            count={filtered.length}
            right={<ToneBadge tone="cyan">{semester.shortLabel}</ToneBadge>}
          />

          {filtered.length === 0 ? (
            <EmptyPanel
              icon={<GraduationCap className="w-5 h-5" />}
              title="No courses match"
              description="Clear the search or the filters to see the full semester list."
            />
          ) : (
            <ListShell>
              {filtered.slice(0, visibleLimit).map((course: CourseGroup) => {
                const pooled = pooledByCode.get(course.code);
                const hasData = !!pooled && pooled.count > 0;
                return (
                  <button
                    key={course.code}
                    type="button"
                    onClick={() => setSelectedCode(course.code)}
                    className="w-full flex items-center gap-3 py-3 px-4 text-left cursor-pointer min-w-0 group"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                      <GraduationCap className="w-4.5 h-4.5" />
                    </span>
                    <ListRowText
                      title={course.code}
                      titleTooltip={course.code}
                      subtitle={`${course.title || "Title not listed"} · ${courseTypeLabel(course.type) || "Type not listed"} · ${course.credits || "?"} cr`}
                    />
                    <span className="flex items-center gap-2 shrink-0">
                      {hasData ? (
                        <ToneBadge tone="emerald" size="sm">
                          μ {pooled.mean.toFixed(0)} · n {pooled.count}
                        </ToneBadge>
                      ) : stats.isFetching ? (
                        <ToneBadge tone="zinc" size="sm">
                          …
                        </ToneBadge>
                      ) : (
                        <ToneBadge tone="zinc" size="sm">
                          No data
                        </ToneBadge>
                      )}
                      <span className="text-xs font-bold text-text-muted dark:text-zinc-500 hidden sm:inline">
                        {course.sections.length}
                      </span>
                      <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>
                );
              })}
              {visibleLimit < filtered.length ? (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((limit) => limit + PAGE_STEP)}
                  className="w-full py-3 px-4 text-xs font-black uppercase tracking-wider text-indigo-500 hover:text-indigo-400 cursor-pointer"
                >
                  Show {Math.min(PAGE_STEP, filtered.length - visibleLimit)} more
                </button>
              ) : null}
            </ListShell>
          )}
        </section>
      )}
    </div>
  );
}
