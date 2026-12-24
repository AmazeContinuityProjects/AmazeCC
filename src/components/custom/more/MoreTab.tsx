import FFCSTimetableTab from "../exams/FFCSTimetableTab";
import SocialTab from "../social/SocialTab";
import { ArrowUpRight } from "lucide-react";
import { navigateToFFCSPlanner } from "@/lib/ffcsNavigation";
import { GhostButton } from "../shared/primitives";

export default function MoreTab({
  attendanceData,
  activeMoreSubTab,
  setActiveMoreSubTab,
  IDs,
  loginToVTOP,
  isSubpageOpen,
  setIsSubpageOpen,
}: {
  attendanceData: any;
  activeMoreSubTab: string;
  setActiveMoreSubTab: (tab: string) => void;
  IDs: any;
  loginToVTOP?: () => Promise<{ cookies: string[]; authorizedID: string; csrf: string }>;
  isSubpageOpen?: boolean;
  setIsSubpageOpen?: (isOpen: boolean) => void;
}) {
  return (
    <div className="animate-fadeIn w-full max-w-7xl mx-auto md:pb-0">
      {/* No "More" header or one-item tab strip: Social has its own title, and
          the FFCS planner is a separate tool, linked below. */}
      <div>
        {activeMoreSubTab !== "ffcs" && (
          <>
            <SocialTab attendanceData={attendanceData} isDemo={IDs?.VtopUsername === "demo"} />
            <div className="mt-6 flex justify-center pb-2">
              <GhostButton
                onClick={() => navigateToFFCSPlanner()}
                className="min-h-11 !border-border-ink bg-surface shadow-brutal-sm"
              >
                Open FFCS planner
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
              </GhostButton>
            </div>
          </>
        )}
        {activeMoreSubTab === "ffcs" && <FFCSTimetableTab />}
      </div>
    </div>
  );
}
