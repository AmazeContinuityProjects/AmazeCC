"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { RefreshCcw } from "lucide-react";
import type { Creds } from "../exams/courseHelpers";

import HostelOverview from "../hostel/HostelOverview";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";

const MessDisplay = dynamic(() => import("../hostel/MessDisplay"));
const LaundryDisplay = dynamic(() => import("../hostel/LaundryDisplay"));
const LeaveDisplay = dynamic(() => import("../hostel/LeaveDisplay"));
const HostelCounsellingView = dynamic(() => import("../hostel/HostelCounsellingView"));
const PaymentsTab = dynamic(() => import("../PaymentsTab"));

interface DashboardHostelFeatureProps {
  activeSubTab: string;
  setActiveSubTab: (tab: string) => void;
  hostelData: any;
  onFetchHostelDetails: () => Promise<void>;
  loginToVTOP: () => Promise<Creds>;
  onSystemBack: () => void;
}

/** Hostel route and its selected subsection (screen-definition driven). */
export default function DashboardHostelFeature({
  activeSubTab,
  setActiveSubTab,
  hostelData,
  onFetchHostelDetails,
  loginToVTOP,
  onSystemBack,
}: DashboardHostelFeatureProps) {
  const [counsellingRefreshKey, setCounsellingRefreshKey] = useState(0);
  const hostelScreen = useResolvedScreen("hostel");
  const messEnabled = hostelScreen?.enabledFeatures.includes("mess-menu") ?? true;
  const laundryEnabled = hostelScreen?.enabledFeatures.includes("laundry") ?? true;
  const outingEnabled = hostelScreen?.enabledFeatures.includes("outing") ?? true;

  useEffect(() => {
    if (!messEnabled && activeSubTab === "mess") setActiveSubTab("overview");
    if (!laundryEnabled && activeSubTab === "laundry") setActiveSubTab("overview");
    if (!outingEnabled && activeSubTab === "leave") setActiveSubTab("overview");
  }, [messEnabled, laundryEnabled, outingEnabled, activeSubTab, setActiveSubTab]);

  return (
    <ScreenFrame screenId="hostel">
      <div>
        {activeSubTab === "overview" && (
          <HostelOverview hostelData={hostelData} setHostelActiveSubTab={setActiveSubTab} />
        )}
        {messEnabled && activeSubTab === "mess" && (
          <MessDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
        )}
        {laundryEnabled && activeSubTab === "laundry" && (
          <LaundryDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
        )}
        {outingEnabled && activeSubTab === "leave" && (
          <LeaveDisplay leaveData={hostelData.leaveHistory} handleHostelDetailsFetch={onFetchHostelDetails} />
        )}
        {activeSubTab === "payment" && <PaymentsTab loginToVTOP={loginToVTOP} onBack={onSystemBack} />}
        {activeSubTab === "counselling" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Hostel Counselling</h2>
              <button
                onClick={() => setCounsellingRefreshKey((key) => key + 1)}
                className="p-2.5 rounded-full bg-info-surface text-info hover:bg-info-surface transition-colors"
                title="Reload"
              >
                <RefreshCcw className="h-5 w-5" />
              </button>
            </div>
            <HostelCounsellingView loginToVTOP={loginToVTOP} refreshKey={counsellingRefreshKey} />
          </div>
        )}
      </div>
    </ScreenFrame>
  );
}
