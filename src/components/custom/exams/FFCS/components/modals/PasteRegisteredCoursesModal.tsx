"use client";

import React, { useState, useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { ClipboardPaste, CheckCircle2, AlertTriangle, Sparkles, BookOpen, Layers } from "lucide-react";
import BottomSheet from "../../../../shared/BottomSheet";
import type { AddedCourse, ParsedCourse } from "@/lib/ffcsTypes";
import { parseUniversalPaste } from "@/features/import/parsePastedText";
import { track } from "@/lib/analytics";

interface PasteRegisteredCoursesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadCourses: (addedCourses: AddedCourse[], parsedCourses: ParsedCourse[], replaceExisting: boolean) => void;
}

const FORMAT_LABELS: Record<string, string> = {
  vtop: "VTOP Registration Format detected",
  markdown: "Markdown Table detected",
  tsv: "TSV / Spreadsheet Paste detected",
  csv: "CSV Format detected",
  piped: "Piped Table (|) detected",
  semicolon: "Semicolon Delimited detected",
  json: "JSON Export detected",
  generic: "Standard Text / List detected",
};

export const PasteRegisteredCoursesModal: React.FC<PasteRegisteredCoursesModalProps> = ({
  isOpen,
  onClose,
  onLoadCourses,
}) => {
  const [text, setText] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(true);

  const parsedData = useMemo(() => {
    if (!text.trim()) return null;
    return parseUniversalPaste(text);
  }, [text]);

  const canApply = Boolean(parsedData && parsedData.addedCourses.length > 0);

  const handleApply = () => {
    if (!parsedData || !canApply) return;
    track("ffcs_paste_registered_courses", {
      count: parsedData.addedCourses.length,
      mode: parsedData.format,
      replace: replaceExisting,
    });
    onLoadCourses(parsedData.addedCourses, parsedData.parsedCourses, replaceExisting);
    setText("");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <BottomSheet
          onClose={onClose}
          overlayId="ffcs-paste-registered-courses"
          maxWidth="max-w-2xl"
          panelZIndex={350}
          backdropZIndex={345}
          contentClassName="flex flex-col gap-4"
          title="Paste Registered Courses"
          subtitle="Paste copied courses in any format (VTOP, CSV, TSV, Markdown table, Piped, or JSON) to load your schedule directly."
          icon={<ClipboardPaste className="w-5 h-5" />}
          accent="bg-secondary border-border-ink text-secondary-foreground"
          closeLabel="Close paste modal"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="vtop-paste-textarea"
                className="text-xs font-semibold text-text-heading flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-primary" />
                <span>Paste Course Schedule / Table</span>
              </label>
              {parsedData && parsedData.addedCourses.length > 0 && (
                <span className="text-xs font-medium text-success-foreground flex items-center gap-1 bg-success-surface px-2.5 py-0.5 rounded-[6px] border border-border-ink">
                  <Sparkles className="w-3 h-3" />
                  {parsedData.addedCourses.length} offerings ({parsedData.uniqueCount} courses,{" "}
                  {parsedData.totalCredits} credits)
                </span>
              )}
            </div>

            <textarea
              id="vtop-paste-textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              spellCheck={false}
              placeholder={`Paste your courses here from any source...\n\nSupports:\n• VTOP Registration page copy-paste\n• Markdown or Piped tables (| Code | Title | Slot | Faculty | Room |)\n• CSV / Excel TSV data (with or without headers)\n• JSON array export`}
              className="w-full bg-surface border border-border-strong rounded-xl p-3 text-xs font-mono text-text-heading resize-y focus:outline-none focus:border-border-ink focus:ring-1 focus:ring-border-ink transition-all custom-scrollbar placeholder:text-muted-foreground/60"
            />

            {/* Live Preview */}
            {parsedData && parsedData.addedCourses.length > 0 ? (
              <div className="flex flex-col gap-2 bg-surface-secondary/20 border border-border-strong rounded-xl p-3">
                <div className="flex items-center justify-between text-xs font-medium text-text-heading">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-primary" /> Detected Courses Preview:
                  </span>
                  <span className="text-secondary-foreground font-semibold text-xs bg-secondary px-2 py-0.5 rounded border border-border-ink">
                    {FORMAT_LABELS[parsedData.format] || "Detected format"}
                  </span>
                </div>

                <div className="max-h-48 overflow-y-auto custom-scrollbar divide-y divide-border-strong/40 pr-1">
                  {parsedData.addedCourses.map((c, idx) => (
                    <div key={idx} className="py-1.5 flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold text-primary-foreground shrink-0 ${c.color || "bg-primary"}`}
                        >
                          {c.code}
                        </span>
                        <span className="truncate text-text-heading font-medium" title={c.title}>
                          {c.title}
                        </span>
                        <span className="text-xs uppercase font-bold text-muted-foreground bg-surface-secondary px-1.5 py-0.5 rounded shrink-0">
                          {c.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-muted-foreground text-xs">
                        <span className="font-mono font-semibold text-text-heading">{c.slots.join("+")}</span>
                        {c.venue && <span>{c.venue}</span>}
                        <span className="truncate max-w-[120px]" title={c.faculty}>
                          {c.faculty}
                        </span>
                        <span className="font-medium text-text-heading tabular-nums">{c.credits} cr</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : text.trim() ? (
              <div className="p-3 bg-warning-surface border border-border-ink rounded-xl text-warning-foreground text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Could not detect any valid course codes or slots. Please check the pasted text.</span>
              </div>
            ) : null}

            {/* Options */}
            <div className="flex items-center justify-between pt-2 border-t border-border-strong/40 text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none text-text-heading font-medium">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="rounded border-border-strong text-primary focus:ring-border-ink w-4 h-4 cursor-pointer"
                />
                <span>Replace courses in current timetable</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:text-text-heading transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  disabled={!canApply}
                  className="bg-primary hover:brightness-110 text-primary-foreground text-xs font-bold px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Load into Timetable
                </button>
              </div>
            </div>
          </div>
        </BottomSheet>
      )}
    </AnimatePresence>
  );
};

export default PasteRegisteredCoursesModal;
