import FFCSTimetableTab from "../exams/FFCSTimetableTab";
import FFCSTimetableTabNeo from "../exams/FFCSTimetableTabNeo";
import SocialTab from "../social/SocialTab";
import PageHeader from "../shared/PageHeader";
import { LayoutGrid } from "lucide-react";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";

export default function MoreTab({
  attendanceData,
  activeMoreSubTab,
  IDs,
}: {
  attendanceData: any;
  activeMoreSubTab: string;
  setActiveMoreSubTab: (tab: string) => void;
  IDs: any;
  loginToVTOP?: () => Promise<{ cookies: string[]; authorizedID: string; csrf: string }>;
  isSubpageOpen?: boolean;
  setIsSubpageOpen?: (isOpen: boolean) => void;
}) {
  const designSystemId = useDesignSystemId();
  const PlannerTab = designSystemId === "neobrutalism" ? FFCSTimetableTabNeo : FFCSTimetableTab;
  return (
    <div className="animate-fadeIn w-full max-w-7xl mx-auto md:pb-0">
      <div className="mb-4 space-y-4">
        <PageHeader icon={<LayoutGrid className="h-5 w-5 text-blue-600 dark:text-blue-400" />} title="More" />
      </div>

      <div>
        {activeMoreSubTab === "social" && <SocialTab isDemo={IDs?.VtopUsername === "demo"} />}
        {activeMoreSubTab === "ffcs" && <PlannerTab />}
      </div>
    </div>
  );
}
