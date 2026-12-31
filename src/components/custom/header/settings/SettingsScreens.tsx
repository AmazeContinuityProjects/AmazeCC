"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Building2,
  Check,
  Clock,
  Database,
  EyeOff,
  GraduationCap,
  Grid,
  Home,
  Percent,
  RefreshCcw,
  Server,
  Smartphone,
} from "lucide-react";
import { cn } from "@amazecontinuityprojects/amazeui";
import config from "../../../../../config.json";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { switchApiHost } from "@/lib/fetch-utils";
import { listMounts, resetMountOrder } from "@/lib/apis/registry";
import { isUniccAllowed, subscribeUniccPermission, withdrawUniccPermission } from "@/lib/uniccPermission";
import { quickPinTabs } from "@/lib/navigation/registry";
import { shownPins, useShownFeatures } from "@/lib/featureSwitches";
import { privacyCategories, setPrivacyMode } from "@/lib/privacyMode";
import { listModes, resolveMode, type SyncMode } from "@/lib/sync-engine/sync-modes";
import { resetSyncedData } from "@/lib/storageRepair";
import { clearStorageKeepingPrivateSignIn } from "@/lib/privateSignIn/preference";
import { FOCUS_RING_INSET } from "@/lib/uiTokens";
import { SegmentedControl, SelectField } from "../../shared/primitives";
import LookSwitchCard from "../../shared/LookSwitchCard";
import PwaInstallCard from "../../shared/PwaInstallCard";
import SyncLogCard from "../../shared/SyncLogCard";
import SyncCadenceGuide from "../../shared/SyncCadenceGuide";
import { SyncModeEditorContent } from "../../shared/SyncModeEditor";
import LocalDataBackupCard from "../LocalDataBackupCard";
import PushNotificationManager from "../PushNotificationManager";
import { ACTION_BUTTON, ConfirmSheet, SettingBox, SettingLine, SettingLink, SettingSwitch } from "./SettingBox";

type Update = (key: string, value: unknown) => void;
type Base = { settings: any; update: Update };

/** One of a short list, where each choice needs a sentence. The whole line is the button. */
function ChoiceLine({
  title,
  hint,
  selected,
  onSelect,
}: {
  title: string;
  hint?: ReactNode;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-secondary",
        FOCUS_RING_INSET,
      )}
    >
      <span className="block min-w-0 flex-1">
        <span className="block text-base font-bold leading-snug text-text-heading">{title}</span>
        {hint ? <span className="mt-0.5 block text-sm leading-snug text-text-muted">{hint}</span> : null}
      </span>
      <span
        aria-hidden
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-border-ink",
          selected ? "bg-primary text-primary-foreground" : "bg-surface",
        )}
      >
        {selected ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

export function AppearanceSettings({
  settings,
  update,
  theme,
  onTheme,
}: Base & { theme: "light" | "dark"; onTheme: (theme: string) => void }) {
  const size = settings?.uiSize === "compact" || settings?.uiSize === "large" ? settings.uiSize : "default";
  return (
    <div className="space-y-6">
      <LookSwitchCard />
      <SettingBox name="Screen" icon={Smartphone} tone="violet">
        <SettingLine wide title="Theme" hint="Dark is pure black.">
          <SegmentedControl
            grow
            value={theme}
            onChange={onTheme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </SettingLine>
        <SettingLine wide title="Text and button size" hint="Small fits more on the screen.">
          <SegmentedControl
            grow
            value={size}
            onChange={(v) => update("uiSize", v)}
            options={[
              { value: "compact", label: "Small" },
              { value: "default", label: "Normal" },
              { value: "large", label: "Large" },
            ]}
          />
        </SettingLine>
      </SettingBox>
      <SettingBox name="Numbers" icon={Percent} tone="sky">
        <SettingSwitch
          title="Decimals in attendance"
          hint="Shows 82.4% instead of 82%."
          checked={settings?.decimalValues === true}
          onChange={(on) => update("decimalValues", on)}
        />
        <SettingSwitch
          title="Calm colors & icons (Classic)"
          hint="Reduces Classic mode colors, gradients, and icons to a quiet UniCC-style slate + blue palette."
          checked={Boolean(settings?.calmPalette)}
          onChange={(on) => update("calmPalette", on)}
        />
        <SettingLine title="Class card layout" hint="Compact rows or detailed cards on Home.">
          <SegmentedControl
            value={settings?.timetablePillStyle === "detailed" ? "detailed" : "compact"}
            onChange={(value) => update("timetablePillStyle", value)}
            options={[
              { value: "compact", label: "Compact" },
              { value: "detailed", label: "Detailed" },
            ]}
          />
        </SettingLine>
        <SettingLine title="Card borders" hint="Subtle hairline or stronger contrast across all cards.">
          <SegmentedControl
            value={settings?.cardBorder === "strong" ? "strong" : "subtle"}
            onChange={(value) => update("cardBorder", value)}
            options={[
              { value: "subtle", label: "Subtle" },
              { value: "strong", label: "Strong" },
            ]}
          />
        </SettingLine>
      </SettingBox>
    </div>
  );
}

export function HomePrivacySettings({ settings, update, setSettings }: Base & { setSettings: (next: any) => void }) {
  const hidden = privacyCategories(settings).length > 0;
  return (
    <div className="space-y-6">
      <SettingBox name="Home" icon={Home} tone="sky">
        <SettingLine wide title="Classes on Home" hint="Detailed shows each class as a bigger card.">
          <SegmentedControl
            grow
            value={settings?.timetablePillStyle === "detailed" ? "detailed" : "compact"}
            onChange={(v) => update("timetablePillStyle", v)}
            options={[
              { value: "compact", label: "Compact" },
              { value: "detailed", label: "Detailed" },
            ]}
          />
        </SettingLine>
        <SettingSwitch
          title="Show my CGPA"
          hint="Adds a CGPA card to Home."
          checked={settings?.showGpa === true}
          onChange={(on) => update("showGpa", on)}
        />
        <SettingSwitch
          title="Show my VTOP photo"
          hint="When off, the AmazeCC logo is shown."
          checked={settings?.showProfilePhoto === true}
          onChange={(on) => {
            update("profilePhotoChosen", true);
            update("showProfilePhoto", on);
          }}
        />
      </SettingBox>

      <SettingBox name="Privacy" icon={EyeOff} tone="violet">
        <SettingSwitch
          title="Privacy mode"
          hint="Hides your CGPA and GPA on Home when others can see your screen. Other pages still show them."
          checked={hidden}
          onChange={(on) => setSettings((prev: any) => setPrivacyMode(prev, on))}
        />
        {hidden ? (
          <SettingLine wide title="CGPA card on Home">
            <SegmentedControl
              grow
              value={settings?.privacyRemoveCgpaCard === false ? "cover" : "remove"}
              onChange={(v) => update("privacyRemoveCgpaCard", v === "remove")}
              options={[
                { value: "remove", label: "Remove it" },
                { value: "cover", label: "Cover it" },
              ]}
            />
          </SettingLine>
        ) : null}
        {hidden ? (
          <SettingLine wide title="Cover hidden numbers with" hint="Tap a covered number to peek.">
            <SegmentedControl
              grow
              value={settings?.privacyCoverStyle === "marker" ? "marker" : "comic"}
              onChange={(v) => update("privacyCoverStyle", v)}
              options={[
                { value: "comic", label: "#@%!" },
                { value: "marker", label: "Marker" },
              ]}
            />
          </SettingLine>
        ) : null}
      </SettingBox>
    </div>
  );
}

const GOALS = [75, 80, 85, 90];

export function SemesterSettings({
  settings,
  update,
  semester,
  selectedSemester,
  onSelectSemester,
  onSwitchSemester,
  residentialStatus,
}: Base & {
  semester: string;
  selectedSemester: string;
  onSelectSemester: (id: string) => void;
  onSwitchSemester: () => void;
  residentialStatus: string;
}) {
  const goal = Number(settings?.targetAttendance) || 75;
  const goals = GOALS.includes(goal) ? GOALS : [...GOALS, goal].sort((a, b) => a - b);
  const dayScholar = residentialStatus === "dayscholar";
  return (
    <div className="space-y-6">
      <SettingBox name="Semester" icon={GraduationCap} tone="sky">
        <SettingLine wide title="Semester">
          <div className="space-y-2.5">
            <SelectField
              aria-label="Semester"
              value={selectedSemester}
              onChange={onSelectSemester}
              options={(config.semesterIDs ?? []).map((id: string) => ({ value: id, label: formatSemesterName(id) }))}
              searchable
              className="w-full"
            />
            {selectedSemester && selectedSemester !== semester ? (
              <button
                type="button"
                onClick={onSwitchSemester}
                className={`${ACTION_BUTTON} w-full bg-primary text-primary-foreground`}
              >
                <RefreshCcw className="h-4 w-4" aria-hidden />
                Switch and sync
              </button>
            ) : null}
          </div>
        </SettingLine>
        <SettingLine wide title="Academic calendar" hint="Sets your working days, holidays and exam dates.">
          <SelectField
            aria-label="Academic calendar"
            value={settings?.calendarType || "ALL"}
            onChange={(v) => update("calendarType", v)}
            options={[
              { value: "ALL", label: "General" },
              { value: "ALL02", label: "Flexible" },
              { value: "ALL03", label: "Freshers" },
              { value: "ALL06", label: "Flexible freshers" },
              { value: "ALL05", label: "Law" },
              { value: "ALL08", label: "Law cohort" },
              { value: "ALL11", label: "Flexible research" },
              { value: "WEI", label: "Weekend classes" },
            ]}
            searchable={false}
            className="w-full"
          />
        </SettingLine>
        <SettingLine wide title="Attendance goal" hint="Used to count how many classes you can skip.">
          <SegmentedControl
            grow
            value={String(goal)}
            onChange={(v) => update("targetAttendance", Number(v))}
            options={goals.map((g) => ({ value: String(g), label: `${g}%` }))}
          />
        </SettingLine>
      </SettingBox>

      <SettingBox name="Where you live" icon={Building2} tone="emerald">
        <SettingLine
          wide
          title="I am a"
          hint={dayScholar ? "Bus pages show, hostel pages are hidden." : "Hostel pages show, bus pages are hidden."}
        >
          <SegmentedControl
            grow
            value={dayScholar ? "dayscholar" : "hosteller"}
            onChange={(v) => {
              update("residentialStatus", v);
              if (v === "hosteller") update("isDayscholarWithBus", false);
            }}
            options={[
              { value: "hosteller", label: "Hosteller" },
              { value: "dayscholar", label: "Day scholar" },
            ]}
          />
        </SettingLine>
        {dayScholar ? null : (
          <SettingSwitch
            title="Only this week's mess menu"
            hint="Leaves out dishes served in other weeks of the month."
            checked={settings?.smartMessFilter === true}
            onChange={(on) => update("smartMessFilter", on)}
          />
        )}
      </SettingBox>
    </div>
  );
}

const MAX_PINS = 4;

export function BottomBarSettings({ settings, update }: Base) {
  const shownFeatures = useShownFeatures();
  const pinned: string[] = settings?.pinnedNavTabs ?? [];
  const tabs = shownPins(quickPinTabs, shownFeatures);
  // Pages that were removed can still be in the saved list; they don't use up a place.
  const active = pinned.filter((id) => tabs.some((t) => t.id === id));
  const full = active.length >= MAX_PINS;
  return (
    <div className="space-y-6">
      <SettingBox
        name="Bottom bar shortcuts"
        icon={Grid}
        tone="sky"
        note={`${active.length} of ${MAX_PINS} chosen. Home and More are always there.${full ? " Turn one off to choose another." : ""}`}
      >
        <div className="flex flex-wrap gap-2.5 p-4">
          {tabs.map((tab) => {
            const on = active.includes(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={on}
                disabled={!on && full}
                onClick={() => update("pinnedNavTabs", on ? active.filter((id) => id !== tab.id) : [...active, tab.id])}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border-2 border-border-ink px-3.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50",
                  on ? "bg-primary text-primary-foreground" : "bg-surface-secondary text-text-primary",
                )}
              >
                {on ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : null}
                {tab.label}
              </button>
            );
          })}
        </div>
      </SettingBox>
      <SettingBox name="Gestures" icon={Smartphone} tone="violet">
        <SettingSwitch
          title="Swipe up to open More"
          hint="Swipe up on the bottom bar."
          checked={settings?.swipeUpModules !== false}
          onChange={(on) => update("swipeUpModules", on)}
        />
      </SettingBox>
    </div>
  );
}

export function NotificationSettings() {
  return (
    <div className="space-y-6">
      <PushNotificationManager />
      <PwaInstallCard />
    </div>
  );
}

const DEFAULT_MODE = "quarterly";

export function SyncSettings({
  settings,
  update,
  customModes,
  onOpen,
}: Base & { customModes: SyncMode[]; onOpen: (screen: "sync-modes" | "sync-skip") => void }) {
  const current = resolveMode(settings?.defaultSyncMode || DEFAULT_MODE, customModes)?.id ?? DEFAULT_MODE;
  return (
    <div className="space-y-6">
      <SettingBox name="What the Sync button gets" icon={RefreshCcw} tone="emerald">
        <div role="radiogroup" aria-label="What the Sync button gets" className="divide-y divide-border-muted">
          {listModes(customModes).map((m) => (
            <ChoiceLine
              key={m.id}
              title={m.label}
              hint={m.builtIn ? m.description : m.description || "Your own sync"}
              selected={m.id === current}
              onSelect={() => update("defaultSyncMode", m.id)}
            />
          ))}
        </div>
        <SettingLink
          title="Make your own sync"
          hint="Pick exactly what it gets."
          onClick={() => onOpen("sync-modes")}
        />
        <SettingLink
          title="Leave things out"
          hint="Skip what you never use, like bus routes."
          onClick={() => onOpen("sync-skip")}
        />
      </SettingBox>

      <SettingBox name="Automatic sync" icon={Clock} tone="amber">
        <SettingLine wide title="Sync by itself" hint="Only while AmazeCC is open.">
          <SegmentedControl
            grow
            value={(settings?.autoSyncInterval as string) || "off"}
            onChange={(v) => update("autoSyncInterval", v)}
            options={[
              { value: "off", label: "Off" },
              { value: "15m", label: "15 min" },
              { value: "30m", label: "30 min" },
              { value: "1h", label: "1 hour" },
            ]}
          />
        </SettingLine>
      </SettingBox>

      <SyncLogCard />
    </div>
  );
}

export function CustomSyncSettings({
  settings,
  update,
  onChanged,
  onRun,
}: Base & { onChanged: (modes: SyncMode[]) => void; onRun?: (id: string) => void }) {
  return (
    <SyncModeEditorContent
      onChanged={onChanged}
      defaultId={settings?.defaultSyncMode || DEFAULT_MODE}
      onSetDefault={(id) => update("defaultSyncMode", id)}
      onRun={onRun}
    />
  );
}

export function LeaveOutSettings() {
  return <SyncCadenceGuide />;
}

/** The server that is asked first. The public cache is only a few open lists, so it is never a choice. */
export function firstServer(): string {
  return listMounts().find((m) => m.lib !== "cache-public" && m.id !== "cache")?.id ?? "legacy";
}

export function DataSettings({
  syncValue,
  onOpen,
}: {
  syncValue: string;
  onOpen: (screen: "sync" | "storage") => void;
}) {
  const [ask, setAsk] = useState<"reload" | "clear" | null>(null);
  const [server, setServer] = useState(firstServer);
  const uniccAllowed = useSyncExternalStore(subscribeUniccPermission, isUniccAllowed, () => false);

  const choose = (id: "legacy" | "hono") => {
    if (id === "hono") switchApiHost("backup");
    else resetMountOrder();
    setServer(firstServer());
  };

  return (
    <div className="space-y-6">
      <SettingBox name="Sync" icon={RefreshCcw} tone="emerald">
        <SettingLink
          title="Sync options"
          hint="What Sync gets, automatic sync, and past syncs."
          value={syncValue}
          onClick={() => onOpen("sync")}
        />
        <SettingLink
          title="Reload my data"
          hint="Fixes missing or wrong data. You stay signed in."
          onClick={() => setAsk("reload")}
        />
      </SettingBox>

      <LocalDataBackupCard />

      <SettingBox name="Server" icon={Server} tone="violet">
        <div role="radiogroup" aria-label="Server" className="divide-y divide-border-muted">
          <ChoiceLine
            title="Main server"
            hint="Best for almost everyone. If it is down, the backup is used."
            selected={server === "legacy"}
            onSelect={() => choose("legacy")}
          />
          <ChoiceLine
            title="Backup server"
            hint="Try this if syncing keeps failing."
            selected={server === "hono"}
            onSelect={() => choose("hono")}
          />
        </div>
        {uniccAllowed ? (
          <SettingLine title="UniCC's server" hint="You allowed it for when ours are down.">
            <button
              type="button"
              onClick={() => {
                withdrawUniccPermission();
                if (server === "unicc") choose("legacy");
              }}
              className={`${ACTION_BUTTON} bg-surface text-text-primary`}
            >
              Stop using
            </button>
          </SettingLine>
        ) : null}
      </SettingBox>

      <SettingBox name="This device" icon={Database} tone="red">
        <SettingLink
          title="Saved data"
          hint="Everything AmazeCC keeps in this browser."
          onClick={() => onOpen("storage")}
        />
        <SettingLink
          danger
          title="Clear everything"
          hint="Removes all saved data and signs you out."
          onClick={() => setAsk("clear")}
        />
      </SettingBox>

      {ask === "reload" ? (
        <ConfirmSheet
          id="settings-reload"
          title="Reload my data?"
          text="AmazeCC downloads your data from VTOP again. You stay signed in, and your tasks and plans are kept. If VTOP is down, your pages stay empty until it is back."
          action="Reload"
          onConfirm={() => {
            resetSyncedData();
            window.location.reload();
          }}
          onClose={() => setAsk(null)}
        />
      ) : null}
      {ask === "clear" ? (
        <ConfirmSheet
          id="settings-clear"
          title="Clear everything?"
          text="This removes your logins, synced data, tasks and plans from this device. It can't be undone, so save a backup first if you want to keep them."
          action="Clear everything"
          onConfirm={() => {
            clearStorageKeepingPrivateSignIn();
            window.location.reload();
          }}
          onClose={() => setAsk(null)}
        />
      ) : null}
    </div>
  );
}
