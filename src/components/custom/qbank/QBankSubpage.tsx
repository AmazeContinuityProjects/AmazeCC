import { plainErrorMessage } from "@/lib/plainError";
import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertCircle, BookOpen, ChevronRight, FileText, GraduationCap, RefreshCcw, UploadCloud } from "lucide-react";
import {
  EmptyPanel,
  GhostButton,
  ListSkeleton,
  PageShell,
  SectionHeader,
  SegmentedControl,
  SubpageScreen,
  ToneBadge,
  useSubpageStack,
} from "../shared/primitives";
import { LIST_ROW, LIST_SHELL, SEARCH_FIELD } from "@/lib/uiTokens";
import UploadPaperModal from "./UploadPaperModal";
import ExamQuestion from "./ExamQuestion";
import { getQBankPapers, getQBankQuestions } from "@/lib/qbankApi";
import { useQBankCourses } from "./useQBankCourses";
import { QBankCourse, QBankPaper, QBankQuestion } from "@/types/qbank.types";

/**
 * One page for the whole question bank.
 *
 * This was two pages — a "Papers Archive" and a "Pure QBank" — reached through a
 * two-item sub-tab strip. They rendered the *same* course grid from the same
 * hook, with the same four filters and the same search box, and differed only in
 * what the drill-down showed: the archive had papers plus a Papers/Questions
 * toggle and an upload button, the pure one had questions only. The archive was
 * a strict superset, so the second page was the first page with the toggle
 * removed — which is why selecting "Pure QBank" showed fewer things for the
 * same click.
 *
 * The drill-down now always offers both tabs, so "Pure QBank" is a filter state
 * (Questions tab preselected) rather than a separate destination.
 */

const SCREENS = ["courses", "course"] as const;
type Screen = (typeof SCREENS)[number];

type CourseFilter = "all" | "current" | "completed" | "global";
type DetailTab = "papers" | "questions";

const COURSE_FILTERS: ReadonlyArray<{ value: CourseFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "current", label: "This term" },
  { value: "completed", label: "Done" },
  { value: "global", label: "Shared" },
];

export default function QBankSubpage({
  allGradesData,
  marksData,
  username,
  setActiveSubTab,
}: {
  allGradesData: any;
  marksData: any;
  /** Only needed to upload; the read paths work signed out. */
  username?: string;
  setActiveSubTab?: (tab: string) => void;
}) {
  const { courses, globalCourses, globalCoursesLoading, termCodes } = useQBankCourses(allGradesData, marksData);
  const stack = useSubpageStack<Screen>({
    screens: SCREENS,
    onExit: () => setActiveSubTab?.("overview"),
  });

  const [selectedCourse, setSelectedCourse] = useState<QBankCourse | null>(null);
  const [papers, setPapers] = useState<QBankPaper[]>([]);
  const [questions, setQuestions] = useState<QBankQuestion[]>([]);
  const [detailTab, setDetailTab] = useState<DetailTab>("papers");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<CourseFilter>("all");

  const handleSelectCourse = async (course: QBankCourse) => {
    setSelectedCourse(course);
    setDetailTab("papers");
    setLoading(true);
    setError(null);
    stack.go("course");

    try {
      // Both lists in one pass. They were fetched sequentially in the two old
      // pages, which put a full round trip between the grid appearing and the
      // second tab having anything in it.
      const [papersJson, questionsJson] = (await Promise.all([
        getQBankPapers(course.code),
        getQBankQuestions(course.code),
      ])) as any[];

      setPapers(papersJson.success ? papersJson.data : []);
      setQuestions(questionsJson.success ? questionsJson.data : []);
    } catch (err: unknown) {
      console.error(err);
      setError(plainErrorMessage(err, "Couldn't load QBank data."));
      setPapers([]);
      setQuestions([]);
    }

    setLoading(false);
  };

  const handleGoBack = () => {
    stack.back();
    setSelectedCourse(null);
    setPapers([]);
    setQuestions([]);
    setError(null);
  };

  /** Class code of every course in the current semester, from the marks payload. */
  const currentCodes = useMemo(
    () =>
      new Set<string>([
        ...termCodes,
        ...(marksData?.courses || []).map(
          (course: any) => course?.classId?.split("_")[0] ?? course?.courseCode ?? course?.code,
        ),
      ]),
    [marksData, termCodes],
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const mine = courses;
    const shared = globalCourses;

    // An empty search shows only the student's own courses, matching what both
    // pages did. Typing widens it to community, because that is when you are
    // looking for a course you do not have.
    // "Shared" lists every shared course without a search; with no courses
    // of your own yet, All shows the shared ones too instead of nothing.
    const base =
      q || courseFilter === "global" || mine.length === 0
        ? Array.from(new Map([...mine, ...shared].map((c) => [c.code, c])).values())
        : mine;

    const matches = base.filter((c) => !q || c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q));

    if (courseFilter === "current") return matches.filter((c) => currentCodes.has(c.code));
    if (courseFilter === "completed") return matches.filter((c) => !currentCodes.has(c.code));
    if (courseFilter === "global") {
      const sharedCodes = new Set(shared.map((c) => c.code));
      return matches.filter((c) => sharedCodes.has(c.code));
    }
    return matches;
  }, [courses, globalCourses, searchQuery, courseFilter, currentCodes]);

  const uploadModal = (
    <AnimatePresence>
      {isUploadModalOpen && (
        <UploadPaperModal
          isOpen={isUploadModalOpen}
          onClose={() => {
            setIsUploadModalOpen(false);
            // Re-fetch: an upload that lands after the modal closes should show
            // up without the reader having to go back and re-enter.
            if (selectedCourse) void handleSelectCourse(selectedCourse);
          }}
          courses={courses}
          username={username}
        />
      )}
    </AnimatePresence>
  );

  const uploadButton = (
    <GhostButton onClick={() => setIsUploadModalOpen(true)} title="Upload a past paper">
      <UploadCloud className="w-3.5 h-3.5" />
      Upload Paper
    </GhostButton>
  );

  // ─── Course list ───
  if (stack.isRoot) {
    return (
      <PageShell
        eyebrow="Tools · Question Bank"
        title="Question Bank"
        subtitle="Past papers and extracted questions, by course."
        onBack={setActiveSubTab ? () => setActiveSubTab("overview") : undefined}
        actions={uploadButton}
      >
        {/* Owner (2026-12-20): chips ran off the phone; a short segmented
            control fits in one row. */}
        <SegmentedControl
          grow
          options={COURSE_FILTERS.map((f) => ({ value: f.value, label: f.label }))}
          value={courseFilter}
          onChange={setCourseFilter}
          className="border border-border-muted bg-surface-secondary md:max-w-lg"
        />

        <div className="relative">
          <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search course name or code"
            aria-label="Search courses"
            className={`${SEARCH_FIELD} pl-10`}
          />
        </div>

        {globalCoursesLoading && <p className="text-xs text-text-muted">Loading community courses…</p>}

        <SectionHeader title="Courses" count={filteredCourses.length} />

        {filteredCourses.length === 0 ? (
          <EmptyPanel
            icon={<GraduationCap className="w-7 h-7" />}
            title="No courses found"
            description="Load your grades data, or upload a paper for any course."
            variant="dashed"
            action={uploadButton}
          />
        ) : (
          // One framed list instead of a heavy card per course; the name
          // leads, the code is metadata. "Papers / Questions" tags carried no
          // information (every course has both tabs) and are gone.
          <div className={LIST_SHELL}>
            {filteredCourses.map((c) => {
              const isCurrent = currentCodes.has(c.code);
              const hasCommunity = globalCourses.some((g) => g.code === c.code);
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => void handleSelectCourse(c)}
                  className={`${LIST_ROW} w-full cursor-pointer text-left`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-text-heading line-clamp-2">{c.title || c.code}</span>
                    <span className="mt-0.5 block font-mono text-xs text-text-muted">
                      {c.code}
                      {isCurrent ? " · this term" : ""}
                    </span>
                  </span>
                  {hasCommunity ? <ToneBadge tone="emerald">Shared</ToneBadge> : null}
                  <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
                </button>
              );
            })}
          </div>
        )}

        {uploadModal}
      </PageShell>
    );
  }

  // ─── Course detail ───
  return (
    <PageShell
      eyebrow="Question Bank"
      title={selectedCourse?.code || ""}
      subtitle={selectedCourse?.title}
      wrap
      onBack={handleGoBack}
      actions={uploadButton}
    >
      <SegmentedControl
        grow
        options={[
          { value: "papers" as DetailTab, label: `Papers (${papers.length})` },
          { value: "questions", label: `Questions (${questions.length})` },
        ]}
        value={detailTab}
        onChange={setDetailTab}
        className="max-w-md"
      />

      {error && (
        <div className="p-4 rounded-2xl border border-border-ink bg-danger-surface text-danger-foreground flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h3 className="font-semibold text-sm">Failed to load QBank data</h3>
            <p className="text-sm mt-1 break-words">{error}</p>
            <button
              type="button"
              onClick={() => selectedCourse && void handleSelectCourse(selectedCourse)}
              className="mt-3 text-xs font-bold flex items-center gap-1 min-h-11 hover:underline active:underline cursor-pointer"
            >
              <RefreshCcw className="w-3 h-3" /> Retry
            </button>
          </div>
        </div>
      )}

      <SubpageScreen id={`${stack.screen}-${detailTab}`}>
        {loading ? (
          <ListSkeleton rows={3} />
        ) : detailTab === "papers" ? (
          papers.length === 0 ? (
            <EmptyPanel
              icon={<FileText className="w-7 h-7" />}
              title="No papers yet for this course"
              description="Be the first to upload one."
              variant="dashed"
              action={uploadButton}
            />
          ) : (
            <div className={LIST_SHELL}>
              {papers.map((p) => (
                <a
                  key={p.source_id}
                  href={p.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${LIST_ROW} cursor-pointer`}
                >
                  <FileText className="h-5 w-5 shrink-0 text-text-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-text-heading">{p.title}</span>
                    <span className="block font-mono text-xs text-text-muted">
                      {[p.source_type, `${p.exam_semester ?? ""} ${p.exam_year ?? ""}`.trim()]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
                </a>
              ))}
            </div>
          )
        ) : questions.length === 0 ? (
          <EmptyPanel
            icon={<BookOpen className="w-7 h-7" />}
            title="No extracted questions found"
            description="Questions appear here once an admin approves the OCR results."
            variant="dashed"
          />
        ) : (
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <ExamQuestion key={q.question_id || idx} question={q} index={idx} />
            ))}
          </div>
        )}
      </SubpageScreen>

      {uploadModal}
    </PageShell>
  );
}
