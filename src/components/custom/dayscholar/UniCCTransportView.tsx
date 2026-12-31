"use client";

import { useMemo, useState } from "react";
import { Bus, Clock, MapPin, Phone, RefreshCcw, Search, X } from "lucide-react";
import type { BusRoute, TransportData } from "@/types/transport";

export interface UniCCTransportViewProps {
  buses: BusRoute[];
  transportData?: TransportData | null;
  transportLoading?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  onBack?: () => void;
}

/**
 * UniCC-styled Transport & Bus Routes page, matching the flat card grid,
 * centered title + blue refresh action, and modal detail pattern used by
 * UniCCAttendanceClassesView, UniCCMarksView, UniCCScheduleView, and UniCCGradesView.
 */
export default function UniCCTransportView({
  buses,
  transportData,
  onRefresh,
  refreshing,
}: UniCCTransportViewProps) {
  const [query, setQuery] = useState("");
  const [selectedRoute, setSelectedRoute] = useState<BusRoute | null>(null);

  const routesByDriver = useMemo(() => {
    const map = new Map<string, BusRoute[]>();
    for (const bus of buses) {
      const key = (bus.driverPhone || bus.driverName || "").trim().toLowerCase();
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(bus);
      map.set(key, list);
    }
    return map;
  }, [buses]);

  const otherDriverRoutes = useMemo(() => {
    if (!selectedRoute) return [];
    const key = (selectedRoute.driverPhone || selectedRoute.driverName || "").trim().toLowerCase();
    if (!key) return [];
    return (routesByDriver.get(key) ?? []).filter((r) => r.id !== selectedRoute.id);
  }, [selectedRoute, routesByDriver]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return buses;
    return buses.filter((bus) => {
      const hay = [
        bus.id,
        bus.route,
        bus.type,
        bus.driverName,
        ...(bus.boardingPoints || []),
        ...(bus.stops || []).map((s) => s.stopName),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [buses, query]);

  return (
    <div className="space-y-5 p-1">
      <div className="flex items-center justify-center gap-3">
        <h1 className="text-center text-xl font-bold text-text-heading">Transport</h1>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh bus routes"
            className="inline-flex items-center justify-center rounded-lg bg-primary p-2 text-primary-foreground transition-colors hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        )}
      </div>

      {/* Registered route summary (when available) */}
      {transportData?.hasRegistration && (
        <div className="unicc-stat-card mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 p-4">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Registered Bus</p>
            <p className="text-base font-semibold text-text-heading">
              {transportData.routeSelected || transportData.busRouteId || "Active registration"}
            </p>
            {transportData.paymentStatus && (
              <p className="text-xs text-text-secondary">Status: {transportData.paymentStatus}</p>
            )}
          </div>
          {transportData.busUrl && (
            <a
              href={transportData.busUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90"
            >
              Live Location
            </a>
          )}
        </div>
      )}

      {/* Search bar */}
      <div className="relative mx-auto max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search route, stop, or driver..."
          aria-label="Search bus routes"
          className="w-full rounded-lg border border-border-muted bg-surface py-2.5 pl-10 pr-4 text-sm text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border-muted bg-surface p-8 text-center text-sm text-text-muted">
          {buses.length === 0 ? "No bus routes available yet." : "No routes match your search."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((bus) => {
            const stopCount = bus.stops?.length || bus.boardingPoints?.length || 0;
            const firstStop = bus.stops?.[0]?.stopName || bus.boardingPoints?.[0];
            const firstTime = bus.stops?.[0]?.pickupTime;

            return (
              <button
                key={bus.id}
                type="button"
                onClick={() => setSelectedRoute(bus)}
                className="unicc-stat-card flex w-full cursor-pointer flex-col items-start gap-2.5 p-4 text-left"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    <Bus className="h-3.5 w-3.5" />
                    {bus.id}
                  </span>
                  {bus.type && (
                    <span className="rounded-full border border-border-strong bg-surface-secondary px-2.5 py-0.5 text-xs text-text-secondary">
                      {bus.type}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-semibold leading-snug text-text-heading">{bus.route}</h3>

                <div className="w-full space-y-1 text-sm text-text-secondary">
                  {firstStop && (
                    <p className="flex items-center gap-2 truncate">
                      <MapPin className="h-4 w-4 shrink-0 text-text-muted" />
                      <span className="truncate">{firstStop}</span>
                    </p>
                  )}
                  {bus.driverName && (
                    <p className="truncate text-xs text-text-muted">
                      Driver: <span className="text-text-secondary">{bus.driverName}</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
                    <span>
                      {stopCount} {stopCount === 1 ? "stop" : "stops"}
                    </span>
                    {firstTime && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {firstTime}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedRoute && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Route ${selectedRoute.id} details`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedRoute(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border-muted bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedRoute(null)}
              aria-label="Close route details"
              className="absolute right-3 top-3 rounded-lg p-2 text-text-secondary hover:bg-surface-hover"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
              <Bus className="h-3.5 w-3.5" />
              {selectedRoute.id}
            </span>
            <h2 className="mt-2 pr-10 text-lg font-semibold text-text-heading">{selectedRoute.route}</h2>

            {(selectedRoute.driverName || selectedRoute.driverPhone) && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary">
                {selectedRoute.driverName && (
                  <span>
                    <strong>Driver:</strong> {selectedRoute.driverName}
                  </span>
                )}
                {selectedRoute.driverPhone && (
                  <a
                    href={`tel:${selectedRoute.driverPhone}`}
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {selectedRoute.driverPhone}
                  </a>
                )}
              </div>
            )}

            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-semibold text-text-heading">Stops & Timings</h3>
              <ul className="divide-y divide-border-muted rounded-lg border border-border-muted">
                {selectedRoute.stops && selectedRoute.stops.length > 0
                  ? selectedRoute.stops.map((stop) => (
                      <li
                        key={`${stop.stopOrder}-${stop.stopName}`}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                      >
                        <span className="text-text-primary">{stop.stopName}</span>
                        {stop.pickupTime && (
                          <span className="shrink-0 text-xs font-medium tabular-nums text-text-muted">
                            {stop.pickupTime}
                          </span>
                        )}
                      </li>
                    ))
                  : (selectedRoute.boardingPoints || []).map((pt, i) => (
                      <li key={`${pt}-${i}`} className="px-3 py-2 text-sm text-text-primary">
                        {pt}
                      </li>
                    ))}
              </ul>
            </div>

            {selectedRoute.placements && selectedRoute.placements.length > 0 && (
              <div className="mt-4 space-y-2">
                <h3 className="text-sm font-semibold text-text-heading">Campus Placements</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selectedRoute.placements.map((p, i) => (
                    <div
                      key={`${p.zone}-${i}`}
                      className="flex items-center justify-between rounded-lg border border-border-muted bg-surface-secondary px-3 py-2 text-sm"
                    >
                      <span className="font-medium text-text-heading">{p.zone}</span>
                      <span className="text-xs tabular-nums text-text-muted">{p.dispersalTime}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {otherDriverRoutes.length > 0 && (
              <div className="mt-4 space-y-2">
                <h3 className="text-sm font-semibold text-text-heading">Other routes by this driver</h3>
                <div className="flex flex-wrap gap-2">
                  {otherDriverRoutes.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => setSelectedRoute(route)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-muted bg-surface-secondary px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-primary hover:bg-surface-hover"
                    >
                      <Bus className="h-3.5 w-3.5 text-primary" />
                      <span>
                        {route.id} — {route.route}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
