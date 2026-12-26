"use client";
import { Loader2, UserRound } from "lucide-react";

import React, { useState } from "react";
import { ENABLE_VITFAC_INTEGRATION, useVitfacReview, useChennaiImage } from "@/lib/vitfacService";
import { getFacultyCdnUrl, toCdnImageUrl } from "@/lib/workerBase";

/*
 * The lightweight vitfac display bits — avatar, review pill, initials —
 * extracted from `FacultyReviewSheet` so routes can render them inline
 * without pulling the whole review sheet into their initial JS bundle.
 * `FacultyReviewSheet` re-exports these for existing importers.
 */

export function VitfacReviewPill({
  employeeId,
  name,
  onClick,
  className = "",
  showEmpty = false,
}: {
  employeeId?: string | null;
  name?: string | null;
  onClick?: (e: React.SyntheticEvent) => void;
  className?: string;
  /**
   * Show a grey "No reviews" chip when the faculty has none, so every row in
   * a list carries the same badge (team review: "for fac without review don't
   * leave it cardless, let it be a grey mini card"). Nothing while loading.
   */
  showEmpty?: boolean;
}) {
  if (!ENABLE_VITFAC_INTEGRATION) return null;
  const { review, loading } = useVitfacReview(employeeId, name);
  if (!review || review.reviews === 0) {
    if (!showEmpty || loading) return null;
    return (
      <span
        title="No vitfac reviews for this faculty yet"
        className={`inline-flex items-center rounded-md border border-border-muted bg-surface-secondary px-1.5 py-0.5 text-xs font-semibold text-text-muted shrink-0 ${className}`.trim()}
      >
        No reviews
      </span>
    );
  }

  const isGreen = review.wPct >= 70;
  const isAmber = review.wPct >= 40 && review.wPct < 70;

  const colorClass = isGreen
    ? "bg-success-surface text-success-foreground border-border-ink hover:bg-success-surface"
    : isAmber
      ? "bg-warning-surface text-warning-foreground border-border-ink hover:bg-warning-surface"
      : "bg-danger-surface text-danger-foreground border-border-ink hover:bg-danger-surface";

  return (
    // A span with button semantics, not a <button>: the pill sits inside
    // clickable rows that are themselves buttons (the FFCS faculty swap
    // sheet), and <button> in <button> is invalid HTML (hydration error).
    <span
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onClick?.(e);
        }
      }}
      title={`vitfac rating: ${review.wPct}% W (${review.reviews} reviews). Click to view breakdown.`}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-xs font-bold transition-all cursor-pointer shrink-0 relative hit-expand touch-press ${colorClass} ${className}`.trim()}
    >
      <span>{review.wPct}% W</span>
      <span className="text-xs opacity-70">({review.reviews})</span>
    </span>
  );
}

export interface FacultyAvatarProps {
  employeeId?: string | null;
  name?: string | null;
  fallbackImageUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  tone?: "blue" | "amber" | "indigo" | "zinc";
  className?: string;
  alt?: string;
}

export function getFacultyInitials(name?: string | null, avatar?: string | null): string {
  if (avatar && avatar.trim()) return avatar.trim();
  if (!name || !name.trim()) return "?";
  const clean = name.replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || "?";
}

export function FacultyAvatar({
  employeeId,
  name,
  fallbackImageUrl,
  size = "md",
  tone = "blue",
  className = "",
  alt,
}: FacultyAvatarProps) {
  const { review, loading: reviewLoading } = useVitfacReview(employeeId, name);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  // Resolve employee ID from prop OR from review match (e.g. when only faculty name was passed)
  const resolvedEmpId = employeeId || review?.employeeId || null;

  // 1. Primary candidate: Unified CDN chokepoint by faculty ID
  const cdnUrl = ENABLE_VITFAC_INTEGRATION && resolvedEmpId ? getFacultyCdnUrl(resolvedEmpId) : null;
  // 2. Direct review base64 image (if already loaded in review)
  const directUrl = ENABLE_VITFAC_INTEGRATION && review?.image ? `data:image/jpeg;base64,${review.image}` : null;
  // 3. Fallback sources: review image_url, chennai media, or fallbackImageUrl
  const chennaiUrl = useChennaiImage(resolvedEmpId);
  const externalFallback =
    (ENABLE_VITFAC_INTEGRATION && review?.image_url ? toCdnImageUrl(review.image_url) : null) ||
    chennaiUrl ||
    (fallbackImageUrl ? toCdnImageUrl(fallbackImageUrl) : null) ||
    null;

  // Prefer CDN chokepoint first unless it failed, then direct base64, then external fallbacks
  const primaryUrl = cdnUrl && !failedUrls.includes(cdnUrl) ? cdnUrl : null;
  const secondaryUrl = directUrl && !failedUrls.includes(directUrl) ? directUrl : null;
  const tertiaryUrl = externalFallback && !failedUrls.includes(externalFallback) ? externalFallback : null;

  const sourceUrl = primaryUrl || secondaryUrl || tertiaryUrl;
  const effectiveUrl = sourceUrl && !failedUrls.includes(sourceUrl) ? sourceUrl : null;

  const sizeClasses = {
    xs: "w-6 h-6 rounded-md text-xs",
    sm: "w-9 h-9 rounded-xl text-xs",
    md: "w-11 h-11 rounded-2xl text-sm",
    lg: "w-14 h-14 rounded-2xl text-base",
    xl: "w-16 h-16 rounded-2xl text-lg",
  }[size];

  const toneClasses = {
    blue: "bg-secondary border-border-ink text-secondary-foreground",
    amber: "bg-warning-surface border-border-ink text-warning-foreground",
    indigo: "bg-secondary border-border-ink text-secondary-foreground",
    zinc: "bg-surface-secondary border-border-ink text-text-muted",
  }[tone];

  // Spinner while the photo is being looked up or downloaded (owner: show a
  // loader, not an empty tile); initials only once we know there is none.
  const spinner = (
    <span aria-hidden="true" className={`absolute inset-0 flex items-center justify-center ${toneClasses}`}>
      <Loader2 className="h-1/2 w-1/2 max-h-5 max-w-5 animate-spin motion-reduce:animate-none opacity-70" />
    </span>
  );

  return (
    <div
      aria-busy={(effectiveUrl ? loadedUrl !== effectiveUrl : reviewLoading) || undefined}
      className={`relative shrink-0 overflow-hidden flex items-center justify-center font-bold select-none border border-border-strong/60 ${sizeClasses} ${className}`}
    >
      {effectiveUrl ? (
        <>
          {loadedUrl !== effectiveUrl && spinner}
          <img
            src={effectiveUrl}
            alt={alt || name || "Faculty"}
            decoding="async"
            onLoad={() => setLoadedUrl(effectiveUrl)}
            onError={() => {
              if (effectiveUrl) {
                setFailedUrls((prev) => [...prev, effectiveUrl]);
              }
            }}
            className={`w-full h-full object-cover rounded-[inherit] ${loadedUrl === effectiveUrl ? "opacity-100" : "opacity-0"}`}
          />
        </>
      ) : reviewLoading ? (
        spinner
      ) : (
        // No photo: a plain person icon (owner: initials like "F(" for
        // "FACE (APT)" looked broken).
        <span
          role="img"
          aria-label={alt || name || "Faculty"}
          className={`w-full h-full flex items-center justify-center ${toneClasses}`}
        >
          <UserRound className="h-3/5 w-3/5 max-h-7 max-w-7" strokeWidth={2} />
        </span>
      )}
    </div>
  );
}
