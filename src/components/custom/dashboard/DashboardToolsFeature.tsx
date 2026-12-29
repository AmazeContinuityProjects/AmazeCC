"use client";

import ToolsTab from "../tools/ToolsTab";
import type { ComponentProps } from "react";
import { ScreenFrame } from "@/lib/designSystem/ScreenFrame";

type ToolsTabProps = ComponentProps<typeof ToolsTab>;

/** Feature boundary for tool pages. */
export default function DashboardToolsFeature(props: ToolsTabProps) {
  return (
    <ScreenFrame screenId="tools">
      <ToolsTab {...props} />
    </ScreenFrame>
  );
}
