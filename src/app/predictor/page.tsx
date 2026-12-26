import { Suspense } from "react";
import type { Metadata } from "next";
import PredictorPageView from "./PredictorPageView";

export const metadata: Metadata = {
  title: "AmazeCC Grade Prediction - Fall Semester 2026-27 Course Curves",
  description:
    "Explore every Fall 2026-27 course's class curve, predicted grade bands, and what-if scores. Sign in with VTOP to open the full AmazeCC predictor for your own marks.",
};

export default function PredictorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center font-mono text-xs uppercase tracking-[0.06em] text-text-muted">
          Loading Grade Prediction…
        </div>
      }
    >
      <PredictorPageView />
    </Suspense>
  );
}
