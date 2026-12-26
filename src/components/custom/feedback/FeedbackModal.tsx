"use client";

import React, { useState, useEffect } from "react";
import { useAtom, useSetAtom } from "jotai";
import {
  isFeedbackModalOpenAtom,
  feedbackModalCategoryAtom,
  isBugRecordingActiveAtom,
  bugRecordingStartedAtAtom,
  hasBugRecordingClipAtom,
  bugRecordingDurationAtom,
  bugRecordingOriginAtom,
} from "@/store/uiAtoms";
import BottomSheet from "../shared/BottomSheet";
import {
  submitPostHogFeedback,
  sendPostHogSupportTicket,
  startPostHogSessionRecording,
  stopPostHogSessionRecording,
  getPostHogSessionReplayUrl,
  resolveCanonicalDistinctId,
} from "@/lib/posthog";
import { useDashboardNavigator } from "../dashboard/DashboardNavigator";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import buildInfo from "@/data/buildInfo.json";
import { captureViewport, reportDetails, shareReport } from "@/lib/screenCapture";
import {
  Bug,
  CheckCircle2,
  ExternalLink,
  HeartHandshake,
  Lightbulb,
  MessageSquare,
  Send,
  Share2,
  Sparkles,
  Video,
  X,
} from "lucide-react";

type FeedbackCategory = "bug" | "feature" | "experience" | "other";

const CATEGORIES: {
  id: FeedbackCategory;
  label: string;
  icon: typeof Bug;
  desc: string;
  badgeClass: string;
}[] = [
  {
    id: "experience",
    label: "Experience",
    icon: Sparkles,
    desc: "Speed, design, UI feel",
    badgeClass: "text-warning-foreground bg-warning-surface border-border-ink",
  },
  {
    id: "feature",
    label: "Feature Request",
    icon: Lightbulb,
    desc: "Ideas for new tools",
    badgeClass: "text-secondary-foreground bg-secondary border-border-ink",
  },
  {
    id: "bug",
    label: "Report Bug",
    icon: Bug,
    desc: "Glitch or broken button",
    badgeClass: "text-danger-foreground bg-danger-surface border-border-ink",
  },
  {
    id: "other",
    label: "Other",
    icon: MessageSquare,
    desc: "General thoughts",
    badgeClass: "text-success-foreground bg-success-surface border-border-ink",
  },
];

const RATINGS = [
  { value: 1, emoji: "😕", label: "Needs Work" },
  { value: 2, emoji: "😐", label: "Okay" },
  { value: 3, emoji: "🙂", label: "Good" },
  { value: 4, emoji: "😊", label: "Great" },
  { value: 5, emoji: "🤩", label: "Amazing!" },
];

export default function FeedbackModal() {
  const [isOpen, setIsOpen] = useAtom(isFeedbackModalOpenAtom);
  const { activeTab, activeSubTab, setActiveTab } = useDashboardNavigator();

  const [category, setCategory] = useAtom(feedbackModalCategoryAtom);
  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [recordSession, setRecordSession] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  // Global reproduction recording state
  const [, setIsBugRecordingActive] = useAtom(isBugRecordingActiveAtom);
  const [, setBugStartedAt] = useAtom(bugRecordingStartedAtAtom);
  const [hasClip, setHasClip] = useAtom(hasBugRecordingClipAtom);
  const [clipDuration, setClipDuration] = useAtom(bugRecordingDurationAtom);
  const setOrigin = useSetAtom(bugRecordingOriginAtom);

  useEffect(() => {
    if (!contact && typeof window !== "undefined") {
      try {
        const saved =
          getTypedStorageItem("amazecc_feedback_email") || getTypedStorageItem("amazecc_feedback_personal_email");
        if (saved) setContact(saved);
      } catch {}
    }
  }, [contact, isOpen]);

  // A screenshot of the screen the student was on, taken before the sheet
  // shows so the sheet is not in it. It only leaves the device through
  // "Share with screenshot" (the student's own share sheet).
  const [shot, setShot] = useState<Blob | null>(null);
  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [includeShot, setIncludeShot] = useState(true);
  const [ready, setReady] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      setReady(false);
      return;
    }
    if (ready) return;
    let done = false;
    const finish = (blob: Blob | null) => {
      if (done) return;
      done = true;
      setShot(blob);
      setIncludeShot(Boolean(blob));
      setReady(true);
    };
    const timer = setTimeout(() => finish(null), 3000);
    void captureViewport().then(finish);
    return () => clearTimeout(timer);
  }, [isOpen, ready]);
  useEffect(() => {
    if (!shot) {
      setShotUrl(null);
      return;
    }
    const url = URL.createObjectURL(shot);
    setShotUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [shot]);

  // When a clip was recorded, ensure recording is flagged on
  useEffect(() => {
    if (hasClip) {
      setRecordSession(true);
    }
  }, [hasClip]);

  if (!isOpen || !ready) return null;

  const screenName = `${activeTab}${activeSubTab ? ` / ${activeSubTab}` : ""}`;
  const handleShare = async () => {
    setShareNote(null);
    const theme =
      typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "Dark" : "Light";
    const text = reportDetails({ message, screen: screenName, build: buildInfo.commitHash || "latest", theme });
    const how = await shareReport(includeShot ? shot : null, text);
    if (how === "saved") setShareNote("Screenshot saved and details copied. Send them together.");
    else if (how === "shared") setShareNote("Shared.");
  };

  const handleClose = () => {
    // If user closes sheet while a recording was toggled on without submitting, stop recording
    if (recordSession && !hasClip) {
      stopPostHogSessionRecording();
      setRecordSession(false);
    }
    setIsOpen(false);
    // Reset after animation
    setTimeout(() => {
      setIsSubmitted(false);
      setMessage("");
      setCategory("experience");
      setRating(5);
      setTicketId(null);
      setShot(null);
      setShareNote(null);
    }, 250);
  };

  const handleStartReplicating = () => {
    setOrigin("modal");
    setRecordSession(true);
    startPostHogSessionRecording();
    setIsBugRecordingActive(true);
    setBugStartedAt(Date.now());
    setHasClip(false);
    // Close the sheet so the user can immediately interact with the screen behind it
    setIsOpen(false);
  };

  const handleDiscardClip = () => {
    stopPostHogSessionRecording();
    setHasClip(false);
    setClipDuration(0);
    setRecordSession(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isSubmitting) return;

    setIsSubmitting(true);

    const sentiment = rating >= 4 ? "positive" : rating === 3 ? "neutral" : "negative";
    const studentCode = resolveCanonicalDistinctId();

    const fullMessage = [
      `**Category**: ${category.toUpperCase()}`,
      `**Rating**: ${rating}/5 (${sentiment})`,
      `**Message**: ${message.trim()}`,
      hasClip ? `**Reproduction Clip**: Recorded in-session (${clipDuration}s)` : "",
      `**Student code**: ${studentCode}`,
      `**Screen**: ${activeTab}${activeSubTab ? ` / ${activeSubTab}` : ""}`,
      `**Commit**: ${buildInfo.commitHash || "latest"}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const shouldAttachRecording = recordSession || hasClip;
    const replayUrl = shouldAttachRecording ? getPostHogSessionReplayUrl() : undefined;

    try {
      const result = await sendPostHogSupportTicket({
        category,
        rating,
        message: fullMessage,
        contact: contact.trim() || undefined,
        includeSessionRecording: shouldAttachRecording,
        metadata: {
          activeTab,
          activeSubTab,
          appVersion: buildInfo.commitHash,
          url: typeof window !== "undefined" ? window.location.href : "",
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
          sentiment,
          rating,
          recording_opt_in: shouldAttachRecording,
          reproduction_clip_duration_seconds: hasClip ? clipDuration : undefined,
          session_replay_url: replayUrl,
          personal_email: contact.trim() || undefined,
        },
      });

      if (contact.trim()) {
        try {
          setTypedStorageItem("amazecc_feedback_email", contact.trim());
        } catch {}
      }

      // Stop recording automatically on submit so it never lingers
      stopPostHogSessionRecording();
      setIsBugRecordingActive(false);
      setHasClip(false);
      setClipDuration(0);

      if (result.ticketId) {
        setTicketId(result.ticketId);
        try {
          const list = getTypedStorageItem("amazecc_support_tickets") || [];
          (list as any[]).unshift({
            id: result.ticketId,
            subject: `${category.toUpperCase()}: ${message.trim().slice(0, 40)}`,
            status: "open",
            created_at: new Date().toISOString(),
            last_message: message.trim(),
          });
          setTypedStorageItem("amazecc_support_tickets", list);
        } catch {}
      }

      setIsSubmitted(true);
    } catch (err) {
      console.error("[FeedbackModal handleSubmit]", err);
      submitPostHogFeedback({
        category,
        rating,
        sentiment,
        message: message.trim(),
        contact: contact.trim() || undefined,
      });
      setIsSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      overlayId="feedback-sheet"
      onClose={handleClose}
      title="Share Feedback"
      subtitle="Help us build a better companion app for VIT"
      icon={<HeartHandshake className="w-5 h-5 text-primary" />}
      maxWidth="max-w-md"
      trailing={
        <button
          type="button"
          onClick={() => {
            handleClose();
            setActiveTab("feedback");
          }}
          className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer mr-1"
          title="Open full feedback & bug report page"
        >
          <span>Full page</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      }
    >
      <div className="p-4 sm:p-5">
        {isSubmitted ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-success-surface text-success-foreground flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 animate-in zoom-in-75 duration-200" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-text-primary">Thank you for your feedback!</h3>
              <p className="text-xs text-text-muted max-w-xs mx-auto leading-relaxed">
                Sent. The developers read every report.
                {ticketId && (
                  <span className="block mt-1 font-mono font-bold text-primary">Ticket ID: #{ticketId}</span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="mt-2 w-full py-2.5 rounded-xl bg-primary hover:brightness-110 text-primary-foreground font-semibold text-xs transition-transform cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Category selection */}
            <div>
              <label className="font-label block text-xs font-semibold text-text-muted mb-2">
                What are you sharing?
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-border-ink bg-secondary ring-1 ring-border-ink"
                          : "border-border-muted bg-surface-secondary/50 hover:bg-surface-secondary"
                      }`}
                    >
                      <div className={`p-1.5 rounded-lg border ${cat.badgeClass}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      {/* Label only: the one-line descriptions were cut off on
                          phones and added little (owner: cluttered). */}
                      <span className="min-w-0 text-sm font-semibold text-text-primary leading-tight">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rating: only for experience feedback (a bug report has no score). */}
            {category === "experience" && (
              <div>
                <label className="font-label block text-xs font-semibold text-text-muted mb-2">
                  How is your experience?
                </label>
                <div className="flex items-center justify-between gap-1.5 p-1.5 rounded-xl bg-surface-secondary/70 border border-border-muted">
                  {RATINGS.map((r) => {
                    const isSelected = rating === r.value;
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setRating(r.value)}
                        title={r.label}
                        aria-label={`${r.value} of 5: ${r.label}`}
                        aria-pressed={isSelected}
                        className={`flex min-h-11 flex-1 flex-col items-center justify-center rounded-[8px] border-2 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-border-ink bg-primary text-primary-foreground shadow-brutal-sm"
                            : "border-transparent text-text-primary hover:border-border-ink"
                        }`}
                      >
                        {/* The number; the word is the tooltip and accessible name (no emoji faces). */}
                        <span className="font-display text-lg font-bold leading-none">{r.value}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Message Area */}
            <div>
              <label className="font-label block text-xs font-semibold text-text-muted mb-1.5">Your message</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  category === "bug"
                    ? "What happened? Steps to reproduce the bug..."
                    : category === "feature"
                      ? "Describe your idea and how it would help you..."
                      : "Tell us what you love or what could be better..."
                }
                className="w-full rounded-xl border-2 border-border-ink bg-surface p-3 text-sm text-text-primary placeholder:text-text-muted focus:border-border-ink focus:outline-none focus:ring-1 focus:ring-border-ink resize-none transition-colors"
              />
            </div>

            {shotUrl && includeShot ? (
              <div className="flex items-center gap-3 rounded-[12px] border border-border-muted bg-secondary/25 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL */}
                <img
                  src={shotUrl}
                  alt="Screenshot of the screen you were on"
                  className="h-20 w-auto max-w-[45%] shrink-0 rounded-[6px] border border-border-ink object-cover object-top"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text-heading leading-tight">Screenshot of this screen</p>
                  <p className="mt-0.5 text-xs text-text-muted leading-snug">
                    Goes with Share. Check it shows nothing you want private.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIncludeShot(false)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-text-muted hover:bg-surface-secondary cursor-pointer"
                  aria-label="Remove screenshot"
                  title="Remove screenshot"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ) : null}

            {/* Contact Info (Optional) */}
            <div>
              <label className="font-label block text-xs font-semibold text-text-muted mb-1.5">
                Email for a reply <span className="font-normal normal-case opacity-70">(optional)</span>
              </label>
              <input
                type="email"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="your.personal@gmail.com"
                className="w-full min-h-11 rounded-xl border-2 border-border-ink bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-border-ink focus:outline-none focus:ring-1 focus:ring-border-ink transition-colors"
              />
            </div>

            {/* ── SESSION REPRODUCTION RECORDING SECTION ── */}
            {hasClip ? (
              <div className="p-3 rounded-2xl border border-border-ink bg-success-surface flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-success-surface text-success-foreground shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-success-foreground block truncate">
                      Reproduction Clip Attached ({clipDuration}s)
                    </span>
                    <span className="text-xs text-text-muted block">
                      Virtual DOM replay ready to submit with ticket
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleStartReplicating}
                    className="px-2.5 py-1 rounded-lg border border-border-muted bg-surface hover:bg-surface-secondary text-xs font-semibold text-text-primary cursor-pointer"
                  >
                    Re-record
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardClip}
                    className="px-2.5 py-1 rounded-lg border border-border-ink text-xs font-semibold text-danger-foreground hover:bg-danger-surface cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            ) : (
              // One compact row (owner: the brown block with a paragraph was too much).
              <div className="flex items-center gap-3 rounded-[12px] border-2 border-border-ink bg-surface-secondary p-3">
                <Video className="h-5 w-5 shrink-0 text-text-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text-heading leading-tight">Show us the bug</p>
                  <p className="mt-0.5 text-xs text-text-muted leading-snug">
                    The sheet closes while you repeat it; tap Finish &amp; Review to come back.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartReplicating}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border-2 border-border-ink bg-surface px-3 font-mono text-xs font-bold uppercase tracking-[0.04em] text-text-heading shadow-brutal-sm brutal-press cursor-pointer"
                >
                  <span className="h-2 w-2 rounded-full bg-coral" aria-hidden />
                  Record
                </button>
              </div>
            )}

            {/* Submit */}
            <div className="space-y-1.5 pt-1">
              <button
                type="submit"
                disabled={isSubmitting || !message.trim()}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] border-2 border-border-ink bg-primary font-mono text-sm font-bold uppercase tracking-[0.04em] text-primary-foreground shadow-brutal-sm brutal-press cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
              >
                <Send className="h-4 w-4" aria-hidden />
                <span>{isSubmitting ? "Sending…" : "Send report"}</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border-2 border-border-ink bg-surface font-mono text-sm font-bold uppercase tracking-[0.04em] text-text-heading shadow-brutal-sm brutal-press cursor-pointer"
              >
                <Share2 className="h-4 w-4" aria-hidden />
                <span>{shot && includeShot ? "Share with screenshot" : "Share"}</span>
              </button>
              {shareNote ? (
                <p role="status" className="text-center text-xs font-medium text-success-foreground">
                  {shareNote}
                </p>
              ) : null}
              <p className="text-center text-xs text-text-muted">
                Send goes to the developers as text. Share opens your share sheet (WhatsApp, Telegram…) with the
                screenshot and app #{buildInfo.commitHash}, this screen ({activeTab}).
              </p>
            </div>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}
