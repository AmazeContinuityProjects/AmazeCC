"use client";

import dynamic from "next/dynamic";
import type { Creds } from "../exams/courseHelpers";

import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";
import { useDesignSystemId, useResolvedScreen } from "@/lib/designSystem/useDesignSystem";

const MessDisplay = dynamic(() => import("../hostel/MessDisplay"));
const MessDisplayNeo = dynamic(() => import("../hostel/MessDisplayNeo"));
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
  const isNeo = useDesignSystemId() === "neobrutalism";
  const MessActive = isNeo ? MessDisplayNeo : MessDisplay;
  const messEnabled = hostelScreen?.enabledFeatures.includes("mess-menu") ?? true;
  const laundryEnabled = hostelScreen?.enabledFeatures.includes("laundry") ?? true;

  return (
    <ScreenFrame screenId="hostel">
      <div>
        {laundryEnabled && activeSubTab === "laundry" ? (
          <LaundryDisplay hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
        ) : (
          messEnabled && <MessActive hostelData={hostelData} handleHostelDetailsFetch={onFetchHostelDetails} />
        )}
      </div>
    </ScreenFrame>
  );
}
