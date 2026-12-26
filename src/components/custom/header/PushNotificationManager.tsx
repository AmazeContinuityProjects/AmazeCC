"use client";

import { getAssetPath } from "@/lib/utils";

import { useState, useEffect } from "react";
import { useAtom, useAtomValue } from "jotai";
import { hostelDataAtom } from "@/store/dataAtoms";
import { settingsAtom } from "@/store";
import { AlertTriangle, Bell, CheckCircle, ListChecks, Moon, Send } from "lucide-react";
import { cleanKey, forgetReminders, PUSH_ON_EVENT, subscribeToPush } from "@/lib/pushSubscription";
import { REMINDERS_EVENT, REMINDERS_STATE, REMINDERS_UNTIL, sendServerTest } from "@/lib/reminders";
import { FIELD_INPUT } from "@/lib/uiTokens";
import { SegmentedControl } from "../shared/primitives";
import { ACTION_BUTTON, SettingBox, SettingLine, SettingSwitch } from "./settings/SettingBox";

/** What will really happen, from the last upload. */
function ReminderStatus({ state, until }: { state: string; until: string }) {
  if (state === "failed") {
    return (
      <SettingLine title="Reminders are not up to date" hint="We couldn't reach our server.">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(PUSH_ON_EVENT))}
          className={`${ACTION_BUTTON} bg-surface text-text-primary`}
        >
          Try again
        </button>
      </SettingLine>
    );
  }
  if (state !== "sent") return null;
  const day = until && new Date(until).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
  return (
    <SettingLine
      title={day ? `Reminders are set until ${day}` : "Nothing to remind you about yet"}
      hint={day ? "They come even when AmazeCC is closed. Opening it adds more days." : "They are added as you sync."}
    />
  );
}

export default function PushNotificationManager() {
  const [settings, setSettings] = useAtom(settingsAtom);
  const isHosteller = Boolean((useAtomValue(hostelDataAtom) as any)?.hostelInfo?.isHosteller);
  const [isSupported, setIsSupported] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [fetchStatus, setFetchStatus] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [reminders, setReminders] = useState({ state: "", until: "" });
  const sentByServer = reminders.state === "sent";
  const [keyDraft, setKeyDraft] = useState(settings.customVapidKey || "");

  useEffect(() => {
    const read = () =>
      setReminders({
        state: localStorage.getItem(REMINDERS_STATE) || "",
        until: localStorage.getItem(REMINDERS_UNTIL) || "",
      });
    read();
    window.addEventListener(REMINDERS_EVENT, read);
    return () => window.removeEventListener(REMINDERS_EVENT, read);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window) {
      setIsSupported(true);
      registerServiceWorker();
    }
  }, []);

  async function registerServiceWorker() {
    try {
      const registration = await navigator.serviceWorker.register(getAssetPath("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();
      setSubscription(sub);
    } catch (e) {
      console.warn("Service worker registration error:", e);
    }
  }

  const updateSettingField = (key: keyof typeof settings, value: any) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      return next;
    });
  };

  async function turnOn() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setFetchStatus(null);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setFetchStatus("Permission denied. Allow notifications for AmazeCC in your browser settings, then try again.");
        return;
      }

      const sub = await subscribeToPush(settings?.customVapidKey);
      setSubscription(sub);
      updateSettingField("pushNotificationsEnabled", true);

      // Trigger local welcome alert via ServiceWorker to ensure click event opens PWA
      const notificationData = { url: window.location.origin };
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification("AmazeCC notifications are on", {
          body: "Notifications are ready. Tap to open AmazeCC.",
          icon: "/favicon.ico",
          data: notificationData,
        });
      } else {
        new Notification("AmazeCC notifications are on", {
          body: "Notifications are ready. Tap to open AmazeCC.",
          icon: "/favicon.ico",
          data: notificationData,
        });
      }

      setFetchStatus("Notifications are on.");
      setTimeout(() => setFetchStatus(null), 4000);
    } catch (error: any) {
      console.error("Push subscription failed:", error);
      setFetchStatus("Could not enable notifications on this device. Try again after reloading.");
    }
  }

  async function saveKey() {
    const typed = keyDraft.trim();
    const key = cleanKey(typed);
    if (typed && !key) {
      setFetchStatus("Invalid key. Paste the public key of your server, 87 letters and numbers.");
      return;
    }
    try {
      if (key && subscription) await forgetReminders(subscription).catch(() => {});
      setSubscription(await subscribeToPush(key ?? undefined));
      updateSettingField("customVapidKey", key ?? "");
      setKeyDraft(key ?? "");
      if (key) {
        localStorage.removeItem(REMINDERS_STATE);
        setReminders({ state: "", until: "" });
      }
      setFetchStatus(key ? "This device now uses your key." : "This device uses our key again.");
    } catch (error) {
      console.error("Changing the push key failed:", error);
      setFetchStatus("Could not change the key. Try again.");
    }
  }

  async function unsubscribeFromPush() {
    if (!subscription) return;
    try {
      await forgetReminders(subscription).catch(() => {});
      await subscription.unsubscribe();
      setSubscription(null);
      updateSettingField("pushNotificationsEnabled", false);
      setFetchStatus("Notifications are off.");
      setTimeout(() => setFetchStatus(null), 3000);
    } catch (error: any) {
      console.error("Unsubscribe error:", error);
      setFetchStatus("Could not turn notifications off. Try again.");
    }
  }

  const sendTestNotification = async () => {
    setIsTesting(true);
    setFetchStatus(null);

    try {
      if (typeof window === "undefined" || !("Notification" in window)) {
        throw new Error("Notifications not supported");
      }

      if (Notification.permission !== "granted") {
        const p = await Notification.requestPermission();
        if (p !== "granted") throw new Error("Permission denied");
      }

      // The real path first: our server, the push service, then this phone.
      if (!cleanKey(settings?.customVapidKey)) {
        if ((await sendServerTest(settings?.pushSoundEnabled === false)) === "sent") {
          setFetchStatus("Our server sent it. It should appear in a few seconds.");
          return;
        }
      }

      const options = {
        body: "Your test notification works. Tap to open AmazeCC.",
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        vibrate: settings?.pushVibrationEnabled !== false ? [100, 50, 100] : undefined,
        data: { url: window.location.origin },
        silent: settings?.pushSoundEnabled === false,
      };

      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification("It works", options);
      } else {
        new Notification("It works", options);
      }

      setFetchStatus("Shown by this device itself. Our server does not send reminders to it yet.");
    } catch (err: any) {
      console.error("Push test failed:", err);
      setFetchStatus("The test notification could not be sent.");
    } finally {
      setIsTesting(false);
      setTimeout(() => setFetchStatus(null), 8000);
    }
  };

  const isEnabled = !!subscription && settings?.pushNotificationsEnabled !== false;
  const isErrorStatus = fetchStatus && /error|failed|denied|invalid|could not/i.test(fetchStatus);

  if (!isSupported) {
    return (
      <SettingBox name="Notifications" icon={Bell} tone="amber">
        {/iphone|ipad|ipod/i.test(navigator.userAgent) ? (
          <div className="space-y-3 p-4 text-base text-text-primary">
            <p>iPhones allow notifications only for apps on the home screen:</p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>Open AmazeCC in Safari and tap the Share button.</li>
              <li>Choose Add to Home Screen, then Add.</li>
              <li>Open AmazeCC from your home screen and come back here.</li>
            </ol>
            <p className="text-sm text-text-muted">It needs iOS 16.4 or newer.</p>
          </div>
        ) : (
          <p className="p-4 text-base text-text-primary">
            This browser can&apos;t show notifications. Try Chrome, Edge or Firefox.
          </p>
        )}
      </SettingBox>
    );
  }

  return (
    <div className="space-y-5">
      <SettingBox name="Notifications" icon={Bell} tone="amber">
        <SettingSwitch
          title="Notifications on this device"
          hint={
            isEnabled
              ? undefined
              : "Classes, exams, assignments and library books. You choose which after turning it on."
          }
          checked={isEnabled}
          onChange={(on) => void (on ? turnOn() : unsubscribeFromPush())}
        />
        {isEnabled ? <ReminderStatus state={reminders.state} until={reminders.until} /> : null}
        {isEnabled ? (
          <SettingLine title="Try it" hint="Sends one to this device now.">
            <button
              type="button"
              onClick={sendTestNotification}
              disabled={isTesting}
              className={`${ACTION_BUTTON} bg-surface text-text-primary`}
            >
              <Send className="h-4 w-4" aria-hidden />
              {isTesting ? "Sending" : "Send a test"}
            </button>
          </SettingLine>
        ) : null}
        {fetchStatus ? (
          <p
            role="status"
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold ${
              isErrorStatus ? "bg-danger-surface text-danger-foreground" : "bg-success-surface text-success-foreground"
            }`}
          >
            {isErrorStatus ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <CheckCircle className="h-4 w-4 shrink-0" aria-hidden />
            )}
            {fetchStatus}
          </p>
        ) : null}
      </SettingBox>

      {isEnabled ? (
        <>
          <SettingBox
            name="What to tell you about"
            icon={ListChecks}
            tone="sky"
            note={sentByServer ? undefined : "For now, reminders arrive only while AmazeCC is open on this device."}
          >
            <SettingSwitch
              title="Classes"
              hint="Before each class starts, with the room."
              checked={settings.notifyClassReminders !== false}
              onChange={(on) => updateSettingField("notifyClassReminders", on)}
            />
            {settings.notifyClassReminders !== false ? (
              <SettingLine wide title="How early">
                <SegmentedControl
                  grow
                  value={String(settings.classReminderLeadMinutes || 15)}
                  onChange={(v) => updateSettingField("classReminderLeadMinutes", Number(v))}
                  options={["5", "10", "15", "30"].map((m) => ({ value: m, label: `${m} min` }))}
                />
              </SettingLine>
            ) : null}
            <SettingSwitch
              title="Exams"
              hint="Date, time and seat before each exam."
              checked={settings.notifyExamAlerts !== false}
              onChange={(on) => updateSettingField("notifyExamAlerts", on)}
            />
            <SettingSwitch
              title="Moodle assignments"
              hint="The evening before and 2 hours before, once Moodle is connected."
              checked={settings.notifyAssignments !== false}
              onChange={(on) => updateSettingField("notifyAssignments", on)}
            />
            <SettingSwitch
              title="Library books"
              hint="The evening before they are due, and that morning."
              checked={settings.notifyLibraryBooks !== false}
              onChange={(on) => updateSettingField("notifyLibraryBooks", on)}
            />
            <SettingSwitch
              title="Morning summary"
              hint="Your first class, the rest of the day, and what is due."
              checked={settings.notifyMorningSummary === true}
              onChange={(on) => updateSettingField("notifyMorningSummary", on)}
            />
            {settings.notifyMorningSummary === true ? (
              <SettingLine wide title="Summary time">
                <SegmentedControl
                  grow
                  value={String(settings.morningSummaryHour || 7)}
                  onChange={(v) => updateSettingField("morningSummaryHour", Number(v))}
                  options={["6", "7", "8"].map((h) => ({ value: h, label: `${h} am` }))}
                />
              </SettingLine>
            ) : null}
            {isHosteller ? (
              <SettingSwitch
                title="Mess menu"
                hint="What is for lunch at 12, and for dinner at 7."
                checked={settings.notifyMessMenu === true}
                onChange={(on) => updateSettingField("notifyMessMenu", on)}
              />
            ) : null}
            <SettingSwitch
              title="New marks and grades"
              hint="If a sync finds them while you are in another app."
              checked={settings.notifyMarksRelease !== false}
              onChange={(on) => updateSettingField("notifyMarksRelease", on)}
            />
            <SettingSwitch
              title="Attendance below your goal"
              hint={`When a sync shows a course under ${settings.targetAttendance ?? 75}%.`}
              checked={settings.notifyAttendanceDrop !== false}
              onChange={(on) => updateSettingField("notifyAttendanceDrop", on)}
            />
          </SettingBox>

          <SettingBox name="Sound and quiet hours" icon={Moon} tone="violet">
            <SettingSwitch
              title="Sound"
              hint="Off shows them silently."
              checked={settings.pushSoundEnabled !== false}
              onChange={(on) => updateSettingField("pushSoundEnabled", on)}
            />
            <SettingSwitch
              title="Quiet hours"
              hint="No reminders between these times."
              checked={settings.pushQuietHoursEnabled === true}
              onChange={(on) => updateSettingField("pushQuietHoursEnabled", on)}
            />
            {settings.pushQuietHoursEnabled ? (
              <SettingLine wide title="From and to">
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label="Quiet hours start"
                    value={settings.pushQuietHoursStart || "22:00"}
                    onChange={(e) => e.target.value && updateSettingField("pushQuietHoursStart", e.target.value)}
                    className={`${FIELD_INPUT} min-w-0 !px-2.5`}
                  />
                  <span className="text-sm text-text-muted">to</span>
                  <input
                    type="time"
                    aria-label="Quiet hours end"
                    value={settings.pushQuietHoursEnd || "07:00"}
                    onChange={(e) => e.target.value && updateSettingField("pushQuietHoursEnd", e.target.value)}
                    className={`${FIELD_INPUT} min-w-0 !px-2.5`}
                  />
                </div>
              </SettingLine>
            ) : null}
          </SettingBox>

          <details className="rounded-[14px] border-2 border-border-ink bg-surface px-4">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold text-text-primary">
              Custom notification key (only if you run your own server)
            </summary>
            <p className="mb-3 text-sm text-text-muted">
              With your own key, only your server can send to this device. Ours can&apos;t, so our reminders arrive only
              while AmazeCC is open.
            </p>
            <div className="mb-4 flex gap-2.5">
              <input
                type="text"
                aria-label="Custom notification key"
                placeholder="Leave empty to use ours"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                className={`${FIELD_INPUT} min-w-0 flex-1 font-mono`}
              />
              <button
                type="button"
                disabled={keyDraft.trim() === (settings.customVapidKey || "")}
                onClick={() => void saveKey()}
                className={`${ACTION_BUTTON} bg-primary text-primary-foreground`}
              >
                Save
              </button>
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
