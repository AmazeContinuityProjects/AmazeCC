"use client";

import { AnimatePresence } from "framer-motion";
import SyncNotification from "@/components/custom/shared/SyncNotification";
import UniccPermissionSheet from "@/components/custom/shared/UniccPermissionSheet";
import { dismissSyncSession, formatSessionMessage, useSyncSession } from "@/lib/sync-engine/sync-session";
import { cancelAllRequests } from "@/lib/sync-engine";
import { isReloadingAtom } from "@/store";
import { useAtom } from "jotai";
import { useState } from "react";
import WhatsNewSheet from "@/components/custom/shared/WhatsNewSheet";
import type { SyncChanges } from "@/lib/syncChanges";

interface SyncSessionHostProps {
  activeModeId?: string;
  modes?: any[];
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
  const [whatsNew, setWhatsNew] = useState<{ title: string; at: number; changes: SyncChanges | null } | null>(null);

  return (
    <>
      <UniccPermissionSheet />
      <AnimatePresence>
        {session.open && session.presentation === "sheet" && (
          <SyncNotification
            message={formatSessionMessage(session.lines)}
            progress={session.progress}
            active={session.open}
            attentionVersion={session.attentionVersion}
            outcome={session.outcome}
            changes={session.changes}
            onOpenWhatsNew={() => {
              setWhatsNew({ title: session.title, at: Date.now(), changes: session.changes });
              dismissSyncSession();
            }}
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
      {whatsNew ? (
        <WhatsNewSheet
          title={whatsNew.title}
          at={whatsNew.at}
          changes={whatsNew.changes}
          onClose={() => setWhatsNew(null)}
        />
      ) : null}
    </>
  );
}
