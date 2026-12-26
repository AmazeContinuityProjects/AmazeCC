"use client";
import { useState, useEffect } from "react";
import { Skeleton } from "@amazecontinuityprojects/amazeui";
import { api, syncEngine } from "@/lib/sync-engine";
import { FileText } from "lucide-react";

export default function AcknowledgementCards({ creds, refreshKey }: { creds: any; refreshKey: number }) {
  const [ack, setAck] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!creds) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        let w: any = null;
        if (refreshKey === 0) {
          try {
            const cached = localStorage.getItem("cache_whoami");
            if (cached) w = JSON.parse(cached);
          } catch {}
        }
        if (!w || refreshKey > 0) {
          try {
            w = await syncEngine.sync("whoami");
          } catch {
            w = null;
          }
          if (!w) {
            try {
              w = await api("whoami", { method: "POST", auth: "vtop" } as any);
            } catch {}
          }
          if (w && !w.error) {
            try {
              localStorage.setItem("cache_whoami", JSON.stringify(w));
            } catch {}
          }
        }
        if (!cancelled) setAck(w?.acknowledgement ?? null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey, creds]);

  if (loading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-5 w-36 rounded-lg" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  const docs = Array.isArray(ack?.documents) ? ack.documents : [];
  if (!docs.length) return null;

  return (
    <div className="solid-card">
      <div className="p-5 border-b border-border-ink">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-text-muted" />
          <h4 className="font-label text-sm font-semibold text-text-muted">
            {ack?.title || "Document Acknowledgement"}
          </h4>
        </div>
        {(ack?.registerNo || ack?.programme || ack?.branch) && (
          <div className="mt-2 text-xs text-text-muted space-y-0.5">
            {ack.registerNo && <div>Register No: {ack.registerNo}</div>}
            {ack.programme && <div>{ack.programme}</div>}
            {ack.branch && <div>{ack.branch}</div>}
          </div>
        )}
      </div>
      <div className="divide-y divide-border-ink ">
        {docs.map((doc: any, idx: number) => {
          const docName = doc?.documentName || doc?.serialNo || "Document";
          const status = doc?.status || "";
          const isSubmitted = /submitted|verified|accepted/i.test(status);
          return (
            <div key={idx} className="flex items-center gap-3 px-5 py-3.5 hover:bg-surface-hover transition-colors">
              <div
                className={`p-1.5 rounded-lg shrink-0 ${
                  isSubmitted ? "bg-success-surface text-success-foreground" : "bg-surface-secondary text-text-muted"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
              </div>
              <p className="text-sm text-text-primary flex-1 min-w-0 leading-snug">{docName}</p>
              <span
                className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-[10px] ${
                  isSubmitted ? "bg-success-surface text-success-foreground" : "bg-surface-secondary text-text-muted "
                } min-h-9`}
              >
                {status || (isSubmitted ? "Verified" : "Pending")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
