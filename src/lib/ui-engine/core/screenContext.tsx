"use client";

import { createContext, useContext } from "react";
import type { ScreenId } from "@/lib/designSystem/screens";

const ScreenContext = createContext<ScreenId | undefined>(undefined);

export function UiScreenProvider({ screenId, children }: { screenId: ScreenId; children: React.ReactNode }) {
  return <ScreenContext.Provider value={screenId}>{children}</ScreenContext.Provider>;
}

export function useUiScreenId(): ScreenId | undefined {
  return useContext(ScreenContext);
}
