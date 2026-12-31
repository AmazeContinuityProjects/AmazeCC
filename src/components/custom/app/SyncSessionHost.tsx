"use client";

import { AnimatePresence } from "framer-motion";
import SyncNotification from "@/components/custom/shared/SyncNotification";
import SyncNotificationNeo from "@/components/custom/shared/SyncNotificationNeo";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";
import UniccPermissionSheet from "@/components/custom/shared/UniccPermissionSheet";
import { dismissSyncSession, formatSessionMessage, useSyncSession } from "@/lib/sync-engine/sync-session";
import { cancelAllRequests } from "@/lib/sync-engine";
import { isReloadingAtom } from "@/store";
import { useAtom } from "jotai";
import type { SyncMode } from "@/lib/sync-engine/sync-modes";

interface SyncSessionHostProps {
  activeModeId?: string;
  modes?: SyncMode[];
  modeLabel?: string;
  onSelectMode?: (modeId: string) => void;
  onOpenEditor?: () => void;
  onChangePassword?: () => void;
  onRetry?: () => void;
}

/** Owns sync-session notification UI and its retry/dismiss interactions. */
export default function SyncSessionHost({
  activeModeId = "quarterly",
  modes,
  modeLabel = "VTOP Sync",
  onSelectMode,
  onOpenEditor,
  onChangePassword,
  onRetry,
}: SyncSessionHostProps = {}) {
  const session = useSyncSession();
  const [isReloading, setIsReloading] = useAtom(isReloadingAtom);
  const NotificationActive = useDesignSystemId() === "neobrutalism" ? SyncNotificationNeo : SyncNotification;

  return (
    <>
      <UniccPermissionSheet />
      <AnimatePresence>
        {session.open && session.presentation === "sheet" && (
          <NotificationActive
            message={formatSessionMessage(session.lines)}
            progress={session.progress}
            active={session.open}
            attentionVersion={session.attentionVersion}
            outcome={session.outcome}
            notice={session.notice}
            loginLight={session.loginLight}
            modeId={activeModeId}
            defaultModeId={activeModeId}
            modes={modes}
            modeLabel={modeLabel}
            onSelectMode={onSelectMode}
            onOpenEditor={onOpenEditor}
            onChangePassword={() => {
              dismissSyncSession();
              if (isReloading) setIsReloading(false);
              onChangePassword();
            }}
            onRetry={onRetry}
            onDismiss={() => {
              cancelAllRequests("User dismissed sync");
              dismissSyncSession();
              if (isReloading) setIsReloading(false);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
