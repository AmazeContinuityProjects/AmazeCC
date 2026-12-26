"use client";

import { loadMessMenu, messMenuFile, messReminders, type MessRow } from "@/lib/messMenu";
import { summarizeChanges } from "@/lib/syncChanges";
import { useSyncSession } from "@/lib/sync-engine/sync-session";
import type { Loan } from "@/lib/libraries/koha";
import { LOANS_EVENT, refreshLibraryDaily, savedLoans } from "@/lib/libraries/account";
import { assignmentReminders, dueWork, loanReminders } from "@/lib/reminderExtras";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import {
  attendanceDataAtom,
  calendarDataAtom,
  hostelDataAtom,
  moodleDataAtom,
  scheduleDataAtom,
  tasksAtom,
} from "@/store/dataAtoms";
import { buildReminderQueue } from "@/lib/taskReminders";
import { settingsAtom } from "@/store/settingsAtoms";
import { demoModeAtom } from "@/store";
import { buildAttendanceDayCardsMap } from "@/lib/attendanceTimetable";
import {
  holidaysFromCalendar,
  planReminders,
  saveReminderState,
  uploadReminders,
  type PlannedReminder,
} from "@/lib/reminders";
import { lastInstructionalDay } from "@/lib/ics";
import { PUSH_ON_EVENT } from "@/lib/pushSubscription";

async function showLocal(title: string, options: NotificationOptions) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    /* blocked by the browser */
  }
}

const BELOW_KEY = "amazecc_below_target_seen";

/**
 * Keeps the encrypted class / exam reminders on the server in step with the
 * data on this phone (lib/reminders.ts), and raises a local alert when a sync
 * drops a course below the attendance target ("you dropped below 75% in
 * Networks"). Renders nothing. Skipped in demo mode.
 *
 * Uploads at most every 6 hours unless the timetable, exams or settings
 * changed; the batch replaces what the server had, so nothing goes stale.
 */
export default function ReminderScheduler() {
  const attendance = useAtomValue(attendanceDataAtom) as any;
  const schedule = useAtomValue(scheduleDataAtom) as any;
  const calendar = useAtomValue(calendarDataAtom) as any;
  const settings = useAtomValue(settingsAtom) as any;
  const tasks = useAtomValue(tasksAtom);
  const moodle = useAtomValue(moodleDataAtom);
  const [loans, setLoans] = useState<Loan[]>([]);
  const demo = useAtomValue(demoModeAtom);
  const [localPlan, setLocalPlan] = useState<PlannedReminder[]>([]);
  const last = useRef<{ sig: string; at: number } | null>(null);

  const list = attendance?.attendance;
  const classes = settings?.notifyClassReminders !== false;
  const exams = settings?.notifyExamAlerts !== false;
  const lead = Number(settings?.classReminderLeadMinutes) || 15;
  const silent = settings?.pushSoundEnabled === false;
  const quietStart = settings?.pushQuietHoursEnabled ? settings.pushQuietHoursStart || "22:00" : "";
  const quietEnd = settings?.pushQuietHoursEnabled ? settings.pushQuietHoursEnd || "07:00" : "";
  // Turning notifications on uploads straight away.
  const [pushOn, setPushOn] = useState(0);
  useEffect(() => {
    const bump = () => setPushOn((n) => n + 1);
    window.addEventListener(PUSH_ON_EVENT, bump);
    return () => window.removeEventListener(PUSH_ON_EVENT, bump);
  }, []);
  useEffect(() => {
    if (demo) return;
    const read = () => setLoans(savedLoans() ?? []);
    read();
    window.addEventListener(LOANS_EVENT, read);
    // After the app has settled; it does nothing without a library login.
    const id = window.setTimeout(() => void refreshLibraryDaily(), 20_000);
    return () => {
      window.removeEventListener(LOANS_EVENT, read);
      window.clearTimeout(id);
    };
  }, [demo]);
  // Lunch and dinner, for hostellers who ask for it.
  const hostelInfo = (useAtomValue(hostelDataAtom) as any)?.hostelInfo;
  const messFile =
    !demo && settings?.notifyMessMenu === true && hostelInfo?.isHosteller ? messMenuFile(hostelInfo) : null;
  const [menu, setMenu] = useState<MessRow[]>([]);
  useEffect(() => {
    let alive = true;
    if (!messFile) setMenu([]);
    else void loadMessMenu(messFile).then((rows) => alive && setMenu(rows));
    return () => {
      alive = false;
    };
  }, [messFile]);
  const assignments = settings?.notifyAssignments !== false;
  const books = settings?.notifyLibraryBooks !== false;
  const morning = settings?.notifyMorningSummary === true ? Number(settings.morningSummaryHour) || 7 : null;
  const customKey = settings?.customVapidKey;
  const target = Number(settings?.targetAttendance || 75);

  const timetable = useMemo(() => (Array.isArray(list) ? buildAttendanceDayCardsMap(list) : {}), [list]);

  // Upload the next two weeks' reminders.
  useEffect(() => {
    const extra = [
      ...(assignments ? assignmentReminders(moodle, tasks) : []),
      ...(books ? loanReminders(loans) : []),
      ...messReminders(menu),
    ];
    if (demo || (!Array.isArray(list) && !tasks.length && !extra.length)) return;
    const taskTimes = buildReminderQueue(tasks, settings);
    const sig = JSON.stringify([
      taskTimes,
      extra,
      morning,
      Object.keys(timetable).length,
      Array.isArray(list) ? list.length : 0,
      !!schedule,
      classes,
      exams,
      lead,
      silent,
      quietStart,
      quietEnd,
      pushOn,
      customKey,
    ]);
    const prev = last.current;
    if (prev && prev.sig === sig && Date.now() - prev.at < 6 * 3_600_000) return;
    const id = window.setTimeout(() => {
      const plan = planReminders({
        timetable: timetable as any,
        classes,
        exams: exams ? schedule?.Schedule || schedule?.schedule : undefined,
        noClassDays: holidaysFromCalendar(calendar?.calendars),
        lastClassDay: lastInstructionalDay(calendar?.calendars),
        leadMinutes: lead,
        tasks: taskTimes,
        extra,
        morningHour: morning,
        dueWork: assignments ? dueWork(moodle, tasks) : dueWork(null, tasks),
        quiet: quietStart ? { start: quietStart, end: quietEnd } : null,
      });
      void uploadReminders(plan, silent, customKey).then((r) => {
        saveReminderState(r, plan);
        // When the server isn't sending them, show them from here while the app is open.
        setLocalPlan(r === "sent" || r === "off" ? [] : plan);
        if (r !== "failed") last.current = { sig, at: Date.now() };
      });
    }, 4000);
    return () => window.clearTimeout(id);
  }, [
    demo,
    list,
    timetable,
    schedule,
    calendar,
    classes,
    exams,
    lead,
    silent,
    quietStart,
    quietEnd,
    pushOn,
    customKey,
    moodle,
    loans,
    menu,
    assignments,
    books,
    morning,
  ]);

  // One timer for the next reminder the server is not sending.
  useEffect(() => {
    if (demo || !localPlan.length) return;
    const id = window.setTimeout(
      () => {
        const now = Date.now();
        for (const r of localPlan) {
          const late = now - r.at.getTime();
          // A laptop that slept through a class should not announce it afterwards.
          if (late >= 0 && late < 5 * 60_000) {
            void showLocal(r.title, { body: r.body, tag: r.tag, silent, data: { url: r.url } });
          }
        }
        setLocalPlan((p) => p.filter((r) => r.at.getTime() > now));
      },
      Math.min(Math.max(0, localPlan[0].at.getTime() - Date.now()), 6 * 3_600_000),
    );
    return () => window.clearTimeout(id);
  }, [demo, localPlan, silent]);

  // Below-target alert after a sync, once per course until it recovers.
  useEffect(() => {
    if (demo || !Array.isArray(list) || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted" || settings?.notifyAttendanceDrop === false) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(BELOW_KEY) || "[]");
    } catch {}
    const below = list
      .map((c: any) => ({
        code: String(c.courseCode || ""),
        name: String(c.courseTitle || c.courseCode || ""),
        pct: Number(String(c.attendancePercentage ?? "").replace("%", "")),
      }))
      .filter((c: { pct: number }) => Number.isFinite(c.pct) && c.pct < target);
    const fresh = below.filter((c: { code: string }) => !seen.includes(c.code));
    const next = below.map((c: { code: string }) => c.code);
    try {
      localStorage.setItem(BELOW_KEY, JSON.stringify(next));
    } catch {}
    // First run only records the baseline; alerts are for new drops.
    if (!seen.length && !localStorage.getItem(`${BELOW_KEY}_init`)) {
      localStorage.setItem(`${BELOW_KEY}_init`, "1");
      return;
    }
    if (!fresh.length) return;
    for (const c of fresh as { code: string; name: string; pct: number }[]) {
      void showLocal(`Below ${target}% in ${c.name}`, {
        body: `Now ${c.pct.toFixed(1)}%. Attend the next classes to get back above ${target}%.`,
        tag: `below-${c.code}`,
        silent,
        data: { url: "/?tab=tools-attendance-predictor" },
      });
    }
  }, [demo, list, target, silent, settings?.notifyAttendanceDrop]);

  // New marks or grades while the student is in another app: the sync's own message is out of sight.
  const { outcome, changes } = useSyncSession();
  const told = useRef<unknown>(null);
  useEffect(() => {
    if (demo || outcome !== "success" || !changes || changes.firstSync || told.current === changes) return;
    told.current = changes;
    if (settings?.notifyMarksRelease === false || document.visibilityState === "visible") return;
    const items = changes.items.filter((i) => i.kind !== "attendance");
    if (!items.length) return;
    // No marks in the text: it can show on a locked phone.
    void showLocal(summarizeChanges({ firstSync: false, items }), {
      body: "Open AmazeCC to see them.",
      tag: "new-marks",
      silent,
      data: { url: "/?tab=academics-courses" },
    });
  }, [demo, outcome, changes, silent, settings?.notifyMarksRelease]);

  return null;
}
