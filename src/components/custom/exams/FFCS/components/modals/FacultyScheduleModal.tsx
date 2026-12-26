"use client";

import WeekView from "@/components/custom/timetable/WeekView";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft, CalendarDays, ChevronRight, Search, Users, X, ExternalLink } from "lucide-react";

import BottomSheet from "../../../../shared/BottomSheet";
import {
  facultyGroupToAddedCourses,
  findFirstMatchingGroup,
  type FacultyNameGroup,
  type FacultyOffering,
} from "../../logic/facultyGroups";
import { sameSlotFacultyAlternatives, splitSlots } from "@/lib/ffcsGenerate";
import type { ParsedCourse } from "@/lib/ffcsTypes";
import { EmptyPanel, IconButton, ListSkeleton } from "../../../../shared/primitives";
import { VitfacReviewPill, FacultyAvatar } from "../FacultyAvatar";
import FacultyReviewSheetHost from "../FacultyReviewSheetHost";
import { ENABLE_VITFAC_INTEGRATION, useVitfacDirectoryProfile } from "@/lib/vitfacService";
import dynamic from "next/dynamic";
import { useFacultyReviewSheet } from "../../hooks/useFacultyReviewSheet";

/*
 * Both sheets are interaction-only, so their code stays out of this modal's
 * own chunk and downloads the moment the student actually opens one —
 * instead of riding along the moment the modal itself loads.
 */
const SlotFacultySwapSheet = dynamic(() => import("../SlotFacultySwapSheet"), { ssr: false });

/**
 * The faculty schedule browser.
 *
 * Two screens in one modal: a list of the faculty name groups the FFCS report
 * produced, and the full week one group teaches. The same component backs both
 * entry points — the planner opens it on the whole list, while the Faculty
 * Explorer opens it with `initialFaculty` and lands straight on the schedule of
 * the first group whose names match that directory entry.
 *
 * The modal speaks the planner's dialect (`bg-surface` / `border-border-strong` /
 * `text-text-heading`) because the timetable grid and the planner are that
 * dialect; it is an overlay, so the page behind it only supplies the backdrop.
 */
export interface FacultyScheduleModalProps {
  open: boolean;
  onClose: () => void;
  groups: FacultyNameGroup[];
  /**
   * A name to resolve against the groups — the Faculty Explorer passes the
   * directory entry's name. The first matching group is selected.
   */
  initialFaculty?: string;
  /**
   * Faculty ERP ID to resolve directly against the groups.
   */
  initialErpId?: string;
  /** True while the report is still being read (Faculty Explorer fetches it). */
  loading?: boolean;
  /** Master parsed courses list if available from caller */
  masterCourses?: ParsedCourse[];
}

export function FacultyScheduleModal({
  open,
  onClose,
  groups,
  initialFaculty,
  initialErpId,
  loading = false,
  masterCourses,
}: FacultyScheduleModalProps) {
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const { target: reviewTarget, open: openFacultyReview, close: closeFacultyReview } = useFacultyReviewSheet();
  const [selectedSwapOffering, setSelectedSwapOffering] = useState<FacultyOffering | null>(null);
  const autoSelectedRef = useRef(false);

  const allMasterCourses: ParsedCourse[] = useMemo(() => {
    if (masterCourses && masterCourses.length > 0) return masterCourses;
    return groups.flatMap((group) =>
      group.offerings.map((off) => ({
        CODE: off.CODE,
        TITLE: off.TITLE,
        TYPE: off.TYPE,
        CREDITS: off.CREDITS,
        SLOT: off.SLOT,
        VENUE: off.VENUE || off.ROOM || "TBA",
        ROOM: off.ROOM || off.VENUE || "TBA",
        FACULTY: off.FACULTY,
        ERP_ID: off.ERP_ID,
      })),
    );
  }, [groups, masterCourses]);

  // Opening the modal is a fresh session: clear the search and, when a name was
  // supplied, resolve it to the first matching group. The ref keeps a later
  // group-list update (an async load landing after mount) from overriding a
  // selection the reader has already made.
  useEffect(() => {
    if (!open) {
      autoSelectedRef.current = false;
      setSelectedKey(null);
      setQuery("");
      return;
    }
    if (autoSelectedRef.current || (!initialFaculty && !initialErpId) || selectedKey) return;
    const match = findFirstMatchingGroup(groups, initialFaculty ?? "", initialErpId);
    if (match) {
      setSelectedKey(match.key);
      autoSelectedRef.current = true;
    }
  }, [open, initialFaculty, initialErpId, groups, selectedKey]);

  const selected = groups.find((group) => group.key === selectedKey) ?? null;
  const openedOnFaculty = Boolean(initialFaculty || initialErpId);
  const selectedEmpId = selected?.erpId || selected?.offerings.find((o) => o.ERP_ID)?.ERP_ID;
  const { profile: directoryProfile } = useVitfacDirectoryProfile(selectedEmpId);
  const courses = useMemo(() => (selected ? facultyGroupToAddedCourses(selected) : []), [selected]);
  // The week view reads attendance-shaped rows (code, title, "+"-joined slots).
  const weekCourses = useMemo(
    () =>
      courses.map((c) => ({
        courseCode: c.code,
        courseTitle: c.title,
        courseType: c.type,
        slotName: c.slots.join("+"),
        slotVenue: c.venue,
      })),
    [courses],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return groups;
    return groups.filter(
      (group) =>
        group.canonical.toLowerCase().includes(term) ||
        group.key.toLowerCase().includes(term) ||
        (group.erpId && group.erpId.toLowerCase().includes(term)) ||
        group.names.some((name) => name.toLowerCase().includes(term)),
    );
  }, [groups, query]);

  return (
    <AnimatePresence>
      {open && (
        <BottomSheet
          onClose={onClose}
          overlayId="ffcs-faculty-schedule"
          maxWidth="max-w-6xl"
          panelZIndex={300}
          backdropZIndex={295}
          showClose={false}
        >
          {/*
            A header card, not a bare heading — the same one the Full Weekly
            Timetable sheet uses, because a bordered box holding the title, one
            line saying what you are looking at, and the X beside it reads
            faster than the sheet's own floating X. `showClose` is off so there
            is exactly one X and it lives next to the thing it closes. The
            z-index pair is still passed through rather than left at the sheet
            default because this modal opens from fullscreen mode, where the tab
            sits at z-100 and a z-60 sheet would land behind it.
          */}
          <div className="space-y-4">
            <div className="p-3.5 sm:p-5 border border-border-muted rounded-[14px] flex items-center justify-between gap-3 bg-surface-secondary">
              <div className="flex items-center gap-3 min-w-0">
                {selected ? (
                  <FacultyAvatar
                    employeeId={selectedEmpId}
                    name={selected.canonical}
                    fallbackImageUrl={
                      directoryProfile?.image
                        ? `data:image/jpeg;base64,${directoryProfile.image}`
                        : directoryProfile?.imageUrl || null
                    }
                    size="md"
                    tone="blue"
                  />
                ) : (
                  <div className="p-2 rounded-2xl bg-secondary border border-border-ink text-secondary-foreground shrink-0">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-bold text-text-heading sm:text-lg">
                    {selected ? selected.canonical : "Faculty Schedule"}
                  </h2>
                  {/* Owner: ID and review stay here (only the list drops them). */}
                  {selected ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {selectedEmpId ? (
                        <span className="rounded-[6px] bg-surface px-1.5 py-0.5 font-mono text-xs font-bold text-text-muted">
                          #{selectedEmpId}
                        </span>
                      ) : null}
                      <VitfacReviewPill
                        employeeId={selectedEmpId}
                        name={selected.canonical}
                        showEmpty
                        onClick={(e) => {
                          e.stopPropagation();
                          openFacultyReview({ name: selected.canonical, employeeId: selectedEmpId });
                        }}
                      />
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground truncate">
                    {selected
                      ? `${selected.offerings.length} class${selected.offerings.length === 1 ? "" : "es"} a week`
                      : "Search every faculty, or pick one to see their week"}
                  </p>
                  {selected &&
                  (directoryProfile?.designation || directoryProfile?.email || directoryProfile?.intercom) ? (
                    <p className="text-xs text-muted-foreground truncate">
                      {directoryProfile?.designation ? `${directoryProfile.designation} · ` : ""}
                      {directoryProfile?.email
                        ? directoryProfile.email
                        : directoryProfile?.intercom
                          ? `Intercom ${directoryProfile.intercom}`
                          : ""}
                      {directoryProfile?.directoryAvailable ? (
                        <a
                          href={`https://directorycc.vit.ac.in/faculty/${selectedEmpId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="ml-1.5 inline-flex items-center gap-0.5 text-primary hover:underline"
                        >
                          directory <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : null}
                    </p>
                  ) : null}
                </div>
              </div>
              <IconButton onClick={onClose} title="Close schedule">
                <X className="w-4 h-4" />
              </IconButton>
            </div>

            {selected ? (
              <div className="space-y-5">
                {/* Opened on one faculty (the Faculty Schedule page): Back
                    returns to that page, not to this sheet's own list (owner). */}
                <button
                  type="button"
                  onClick={() => (openedOnFaculty ? onClose() : setSelectedKey(null))}
                  className="inline-flex min-h-9 items-center gap-2 text-xs font-bold text-muted-foreground hover:text-text-heading transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to faculty list
                </button>

                {selected.names.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-label text-xs font-bold text-muted-foreground">Also listed as</span>
                    {selected.names.map((name) => (
                      <span
                        key={name}
                        className="text-xs font-bold px-2 py-0.5 rounded-md bg-surface-secondary text-text-heading border border-border-strong"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}

                {/* One clickable week: classes at their real times, tap for
                    details (team review: "spatial recognition works better
                    than a list of timings"; the Day/Week toggle was too full). */}
                <WeekView attendance={weekCourses} emptyText="No timetabled classes for this faculty this semester." />

                {/* Courses taught: a stacked list instead of a wide table, so
                    nothing scrolls sideways on a phone (owner). */}
                <section className="space-y-2">
                  <h3 className="px-1 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Courses taught
                  </h3>
                  <ul className="divide-y divide-border-muted overflow-hidden rounded-[14px] border border-border-muted bg-surface">
                    {selected.offerings.map((offering, index) => {
                      const slotTokens = splitSlots(offering.SLOT);
                      const alts = sameSlotFacultyAlternatives(
                        offering.CODE,
                        slotTokens,
                        { faculty: offering.FACULTY, employeeId: offering.ERP_ID },
                        allMasterCourses,
                      );
                      const count = 1 + alts.length;
                      const lab = /LA|LO|LAB|P$/i.test(String(offering.TYPE ?? ""));
                      return (
                        <li
                          key={`${offering.CODE}-${offering.SLOT}-${index}`}
                          className="flex items-center gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-text-heading">
                              {offering.TITLE || offering.CODE}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted">
                              <span className="font-mono font-bold text-text-primary">{offering.SLOT}</span>
                              <span>{lab ? "Lab" : "Theory"}</span>
                              <span>{offering.ROOM || offering.VENUE || "Room TBA"}</span>
                              <span className="font-mono">{offering.CODE}</span>
                            </p>
                          </div>
                          {count > 1 ? (
                            <button
                              type="button"
                              onClick={() => setSelectedSwapOffering(offering)}
                              title={`${count} faculty teach this slot`}
                              aria-label={`${count} faculty teach ${offering.CODE} in ${offering.SLOT}`}
                              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-[8px] border border-border-muted px-2 text-xs font-semibold text-text-muted hover:border-border-ink hover:text-text-heading cursor-pointer"
                            >
                              <Users className="h-3.5 w-3.5" />
                              {count}
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search faculty by name…"
                    aria-label="Search faculty"
                    className="w-full rounded-xl border border-border-muted bg-secondary/25 focus:border-border-ink focus:bg-surface pl-11 pr-4 py-2.5 text-sm text-text-heading focus:outline-none focus:border-border-ink transition-colors"
                  />
                </div>

                {loading ? (
                  <ListSkeleton rows={5} leading="dot" />
                ) : filtered.length === 0 ? (
                  <EmptyPanel
                    icon={<CalendarDays className="h-7 w-7" />}
                    tone="indigo"
                    title={query ? "No faculty found" : "No course report loaded"}
                    description={
                      query
                        ? `Nothing in the report matches “${query}”.`
                        : "Open the FFCS Planner once to load the course report, then come back."
                    }
                    action={
                      query ? (
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 cursor-pointer"
                        >
                          Clear search
                        </button>
                      ) : null
                    }
                  />
                ) : (
                  <div className="rounded-xl border border-border-strong overflow-hidden divide-y divide-border">
                    {filtered.map((group) => {
                      const empId = group.offerings.find((o) => o.ERP_ID)?.ERP_ID;
                      return (
                        <div
                          key={group.key}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedKey(group.key)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedKey(group.key);
                            }
                          }}
                          className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-secondary/30 transition-colors cursor-pointer"
                        >
                          {/*
                        Avatars in the (possibly huge) list view must not trigger
                        a per-row image fetch: hundreds of concurrent
                        chennai.vit.ac.in lookups decode hundreds of images and
                        crash the renderer. Images are resolved only for the
                        selected faculty below.
                      */}
                          <FacultyAvatar employeeId={null} name={group.canonical} size="sm" tone="blue" />
                          <span className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-text-heading truncate">{group.canonical}</span>
                              <VitfacReviewPill
                                employeeId={empId}
                                name={group.canonical}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openFacultyReview({
                                    name: group.canonical,
                                    employeeId: empId,
                                  });
                                }}
                              />
                            </div>
                            <span className="block text-xs text-muted-foreground truncate">
                              {group.offerings.length} class{group.offerings.length === 1 ? "" : "es"}
                              {group.names.length > 1
                                ? ` · ${group.names.length} spelling${group.names.length === 1 ? "" : "s"}`
                                : ""}
                            </span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground flex-wrap gap-2">
                  <span>
                    Schedules come from the FFCS course report. A faculty member appears here only if they teach a class
                    in it.
                  </span>
                  {ENABLE_VITFAC_INTEGRATION && (
                    <a
                      href="https://vitfac.pages.dev"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-success-foreground font-semibold hover:underline"
                    >
                      <span>Leave a review on vitfac</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <FacultyReviewSheetHost target={reviewTarget} onClose={closeFacultyReview} />

          <AnimatePresence>
            {selectedSwapOffering && (
              <SlotFacultySwapSheet
                code={selectedSwapOffering.CODE}
                courseTitle={selectedSwapOffering.TITLE}
                halves={[
                  {
                    id: `fac-sched-${selectedSwapOffering.CODE}-${selectedSwapOffering.SLOT}`,
                    code: selectedSwapOffering.CODE,
                    title: selectedSwapOffering.TITLE,
                    type: selectedSwapOffering.TYPE,
                    credits: selectedSwapOffering.CREDITS,
                    slots: splitSlots(selectedSwapOffering.SLOT),
                    venue: selectedSwapOffering.ROOM || selectedSwapOffering.VENUE || "TBA",
                    faculty: selectedSwapOffering.FACULTY,
                    employeeId: selectedSwapOffering.ERP_ID,
                    color: "bg-primary",
                  },
                ]}
                masterCourses={allMasterCourses}
                onClose={() => setSelectedSwapOffering(null)}
                backdropZIndex={450}
                panelZIndex={455}
              />
            )}
          </AnimatePresence>
        </BottomSheet>
      )}
    </AnimatePresence>
  );
}

export default FacultyScheduleModal;
