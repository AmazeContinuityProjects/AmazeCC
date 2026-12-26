"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useAtom } from "jotai";
import { ATTENDANCE_PAGE_TABS } from "@/lib/attendancePages";
import {
  activeAttendanceSubTabAtom,
  activeDayscholarSubTabAtom,
  activeMoreSubTabAtom,
  activeProfileSubTabAtom,
  activeSubTabAtom,
  activeTabAtom,
  activeToolsSubTabAtom,
  hostelActiveSubTabAtom,
} from "@/store/uiAtoms";

type NavigatorValue = {
  courseDashboardTarget: CourseDashboardTarget;
  setCourseDashboardTarget: (update: SetStateAction<CourseDashboardTarget>) => void;
  activePageResetKey: number;
  selectTab: (tab: string) => void;
  activeTab: string;
  setActiveTab: (update: SetStateAction<string>) => void;
  activeSubTab: string;
  setActiveSubTab: (update: SetStateAction<string>) => void;
  activeAttendanceSubTab: string;
  setActiveAttendanceSubTab: (update: SetStateAction<string>) => void;
  activeToolsSubTab: string;
  setActiveToolsSubTab: (update: SetStateAction<string>) => void;
  activeDayscholarSubTab: string;
  setActiveDayscholarSubTab: (update: SetStateAction<string>) => void;
  activeMoreSubTab: string;
  setActiveMoreSubTab: (update: SetStateAction<string>) => void;
  activeProfileSubTab: string;
  setActiveProfileSubTab: (update: SetStateAction<string>) => void;
  hostelActiveSubTab: string;
  setHostelActiveSubTab: (update: SetStateAction<string>) => void;
};

export type CourseDashboardTarget = { courseCode: string; targetTab?: string } | null;

const DashboardNavigatorContext = createContext<NavigatorValue | null>(null);

/** Owns the app's selected dashboard route and normalizes legacy route ids. */
export function DashboardNavigatorProvider({ children }: { children: ReactNode }) {
  const [courseDashboardTarget, setCourseDashboardTarget] = useState<CourseDashboardTarget>(null);
  const [activePageResetKey, setActivePageResetKey] = useState(0);
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);
  const [activeSubTab, setActiveSubTab] = useAtom(activeSubTabAtom);
  const [activeAttendanceSubTab, setActiveAttendanceSubTabAtom] = useAtom(activeAttendanceSubTabAtom);
  const [activeToolsSubTab, setActiveToolsSubTab] = useAtom(activeToolsSubTabAtom);
  const [activeDayscholarSubTab, setActiveDayscholarSubTab] = useAtom(activeDayscholarSubTabAtom);
  const [activeMoreSubTab, setActiveMoreSubTab] = useAtom(activeMoreSubTabAtom);
  const [activeProfileSubTab, setActiveProfileSubTab] = useAtom(activeProfileSubTabAtom);
  const [hostelActiveSubTab, setHostelActiveSubTab] = useAtom(hostelActiveSubTabAtom);
  // Tab content mounts a whole screen synchronously; as a transition React
  // keeps the tapped control responsive and can interrupt the render, which is
  // what removes the input hitch on slower phones.
  const [, startTransition] = useTransition();
  const selectTab = useCallback(
    (tab: string) => {
      startTransition(() => {
        if (tab === activeTab) setActivePageResetKey((key) => key + 1);
        setActiveTab(tab);
      });
    },
    [activeTab, setActiveTab],
  );

  // ?tab= deep links are handled once, in NavigationTabs, through the module
  // registry (ids and aliases). This used to also set the raw value as the
  // tab, so an unknown one ("?tab=settings") left an empty page instead of
  // Home.

  /**
   * The attendance pages are top-level tabs now (`calendar`, `od`,
   * `circulars`, `predictor`). The old setter is kept as a mapping so every
   * existing caller navigates to the page instead of flipping a subtab that no
   * longer drives the route; the atom mirrors the route for readers that still
   * show the current attendance sub-page.
   */
  const setActiveAttendanceSubTab = useCallback(
    (sub: string) => {
      selectTab(sub);
    },
    [selectTab],
  );
  useEffect(() => {
    if (ATTENDANCE_PAGE_TABS.includes(activeTab as (typeof ATTENDANCE_PAGE_TABS)[number])) {
      setActiveAttendanceSubTabAtom(activeTab as (typeof ATTENDANCE_PAGE_TABS)[number]);
    }
  }, [activeTab, setActiveAttendanceSubTabAtom]);

  useEffect(() => {
    const academicsHome = "courses-simplified";
    const academicsScreens = new Set([
      academicsHome,
      "simplified-academics",
      "overview",
      "course-dashboard",
      "grades",
      "curriculum",
      "cgpa-predictor",
      "schedule",
      "marks-predictor",
    ]);

    if (activeTab === "academics" && !academicsScreens.has(activeSubTab)) {
      setActiveSubTab(academicsHome);
    }
    if (activeTab === "more" && activeMoreSubTab === "qbank") {
      setActiveTab("tools");
      setActiveToolsSubTab("qbank");
    }
    if (activeTab === "hostel" && hostelActiveSubTab === "payment") {
      setActiveTab("payments");
    }
    if (activeTab === "profile" && activeProfileSubTab === "preferences") {
      setActiveProfileSubTab("settings");
    }
  }, [
    activeTab,
    activeSubTab,
    activeMoreSubTab,
    hostelActiveSubTab,
    activeProfileSubTab,
    setActiveSubTab,
    setActiveTab,
    setActiveToolsSubTab,
    setActiveProfileSubTab,
  ]);

  const value = useMemo(
    () => ({
      courseDashboardTarget,
      setCourseDashboardTarget,
      activePageResetKey,
      selectTab,
      activeTab,
      setActiveTab,
      activeSubTab,
      setActiveSubTab,
      activeAttendanceSubTab,
      setActiveAttendanceSubTab,
      activeToolsSubTab,
      setActiveToolsSubTab,
      activeDayscholarSubTab,
      setActiveDayscholarSubTab,
      activeMoreSubTab,
      setActiveMoreSubTab,
      activeProfileSubTab,
      setActiveProfileSubTab,
      hostelActiveSubTab,
      setHostelActiveSubTab,
    }),
    [
      courseDashboardTarget,
      setCourseDashboardTarget,
      activePageResetKey,
      selectTab,
      activeTab,
      setActiveTab,
      activeSubTab,
      setActiveSubTab,
      activeAttendanceSubTab,
      setActiveAttendanceSubTab,
      activeToolsSubTab,
      setActiveToolsSubTab,
      activeDayscholarSubTab,
      setActiveDayscholarSubTab,
      activeMoreSubTab,
      setActiveMoreSubTab,
      activeProfileSubTab,
      setActiveProfileSubTab,
      hostelActiveSubTab,
      setHostelActiveSubTab,
    ],
  );

  return <DashboardNavigatorContext.Provider value={value}>{children}</DashboardNavigatorContext.Provider>;
}

export function useDashboardNavigator(): NavigatorValue {
  const navigator = useContext(DashboardNavigatorContext);
  if (!navigator) throw new Error("useDashboardNavigator must be used inside DashboardNavigatorProvider");
  return navigator;
}

/** Mounts only the page selected by the navigator. */
export function DashboardRoute({
  route,
  enabled = true,
  children,
}: {
  route: string;
  enabled?: boolean;
  children: ReactNode;
}) {
  const { activeTab } = useDashboardNavigator();
  // A short fade-and-rise when a page opens, like a native app's screen
  // change (owner review: switching pages felt abrupt). Keyed by route so it
  // replays per page; off for reduced motion.
  return enabled && activeTab === route ? (
    <div key={route} className="page-enter">
      {children}
    </div>
  ) : null;
}
