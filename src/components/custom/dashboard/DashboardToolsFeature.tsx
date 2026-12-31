"use client";

import dynamic from "next/dynamic";
import ToolsTab from "../tools/ToolsTab";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";

const ToolsTabNeo = dynamic(() => import("../tools/ToolsTabNeo"));
import type { ComponentProps } from "react";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";

type ToolsTabProps = ComponentProps<typeof ToolsTab>;

/** Feature boundary for tool pages. */
export default function DashboardToolsFeature(props: ToolsTabProps) {
  const ActiveToolsTab = useDesignSystemId() === "neobrutalism" ? ToolsTabNeo : ToolsTab;
  return (
    <ScreenFrame screenId="tools">
      <ActiveToolsTab {...props} />
    </ScreenFrame>
  );
}
