"use client";

import BrandBackButton from "@/components/custom/shared/primitives/BrandBackButton";
import { useState } from "react";
import dynamic from "next/dynamic";
import { RefreshCcw } from "lucide-react";
import type { Creds } from "../exams/courseHelpers";
import { PageSkeleton } from "../shared/primitives/PageSkeleton";

import HostelOverview from "../hostel/HostelOverview";

const subpageLoading = (label: string) => {
  const LoadingSubpage = () => <PageSkeleton label={`Loading ${label}`} tiles={0} rows={4} />;
  LoadingSubpage.displayName = `Loading ${label}`;
  return LoadingSubpage;
};

const MessDisplay = dynamic(() => import("../hostel/MessDisplay"), { loading: subpageLoading("mess menu") });
const LaundryDisplay = dynamic(() => import("../hostel/LaundryDisplay"), { loading: subpageLoading("laundry") });
const LeaveDisplay = dynamic(() => import("../hostel/LeaveDisplay"), { loading: subpageLoading("leave history") });
const HostelCounsellingView = dynamic(() => import("../hostel/HostelCounsellingView"), {
  loading: subpageLoading("hostel counselling"),
});
const PaymentsTab = dynamic(() => import("../PaymentsTab"), { loading: subpageLoading("hostel payments") });

interface DashboardHostelFeatureProps {
  activeSubTab: string;
  setActiveSubTab: (tab: string) => void;
  hostelData: any;
  onFetchHostelDetails: () => Promise<void>;
  loginToVTOP: () => Promise<Creds>;
  onSystemBack: () => void;
}

/** Hostel route and its selected subsection. */
export default function DashboardHostelFeature({
  activeSubTab,
  setActiveSubTab,
  hostelData,
  onFetchHostelDetails,
  loginToVTOP,
  onSystemBack,
}: DashboardHostelFeatureProps) {
  const [counsellingRefreshKey, setCounsellingRefreshKey] = useState(0);

  return (
    <div className="space-y-4">
      {/* Sub-screens get the brand Back button to Hostel Hub, like every
          other page (they had none, so the only way back was the sidebar). */}
      {activeSubTab !== "overview" && activeSubTab !== "payment" && (
        <BrandBackButton onClick={() => setActiveSubTab("overview")} label="Hostel Hub" />
      )}
      {activeSubTab === "overview" && (
        <HostelOverview hostelData={hostelData} setHostelActiveSubTab={setActiveSubTab} />
      )}
      {activeSubTab === "mess" && (
        <MessDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
      )}
      {activeSubTab === "laundry" && (
        <LaundryDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
      )}
      {activeSubTab === "leave" && (
        <LeaveDisplay leaveData={hostelData.leaveHistory} handleHostelDetailsFetch={onFetchHostelDetails} />
      )}
      {activeSubTab === "payment" && <PaymentsTab loginToVTOP={loginToVTOP} onBack={onSystemBack} />}
      {activeSubTab === "counselling" && (
        <div className="space-y-4">
          <div className="flex items-center justify-end">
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
  );
}
