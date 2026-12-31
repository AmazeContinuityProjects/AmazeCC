"use client";

import dynamic from "next/dynamic";
import type { Creds } from "../exams/courseHelpers";

import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useResolvedScreen } from "@/lib/designSystem/useDesignSystem";

const MessDisplay = dynamic(() => import("../hostel/MessDisplay"));
const LaundryDisplay = dynamic(() => import("../hostel/LaundryDisplay"));

interface DashboardHostelFeatureProps {
  activeSubTab: string;
  setActiveSubTab: (tab: string) => void;
  hostelData: object;
  onFetchHostelDetails: () => Promise<void>;
  loginToVTOP?: () => Promise<Creds>;
  onSystemBack?: () => void;
}

/** Hostel route: Mess menu and Laundry only (matches simpler-app). */
export default function DashboardHostelFeature({
  activeSubTab,
  hostelData,
  onFetchHostelDetails,
}: DashboardHostelFeatureProps) {
  const hostelScreen = useResolvedScreen("hostel");
  const messEnabled = hostelScreen?.enabledFeatures.includes("mess-menu") ?? true;
  const laundryEnabled = hostelScreen?.enabledFeatures.includes("laundry") ?? true;

  return (
    <ScreenFrame screenId="hostel">
      <div>
        {laundryEnabled && activeSubTab === "laundry" ? (
          <LaundryDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
        ) : (
          messEnabled && <MessDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
        )}
      </div>
    </ScreenFrame>
  );
}
