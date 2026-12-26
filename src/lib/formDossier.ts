/**
 * Public entry point for the print-friendly FFCS dossier.
 *
 * The pure renderer lives in `formDossier.render.ts` so the PDF worker can
 * import it without pulling in the worker bridge (which would create a
 * circular chunk dependency). Everything else is re-exported for existing
 * consumers.
 */
import { expandCourseHalves, sameSlotFacultyAlternatives } from "@/lib/ffcsGenerate";
import { facultyReviewKey, renderFormDossierPdf, type PrintDossierParams } from "./formDossier.render";

export * from "./formDossier.render";

/**
 * Build the print-friendly dossier as an A4 portrait PDF.
 * Offloads generation to a Web Worker when available, falling back to inline main-thread rendering.
 */
export async function createPrintDossierPdf(params: PrintDossierParams): Promise<ArrayBuffer> {
  let preparedParams = params;
  try {
    if (typeof window !== "undefined") {
      const vitfac = await import("@/lib/vitfacService");
      const vitfacEnabled = vitfac.isVitfacIntegrationEnabled();
      const faculty = new Map<string, { employeeId?: string; name: string }>();
      const addFaculty = (entry: { employeeId?: string | null; name?: string | null }) => {
        const name = entry.name?.trim();
        if (!name) return;
        const normalized = { employeeId: entry.employeeId?.trim() || undefined, name };
        faculty.set(facultyReviewKey(normalized), normalized);
      };

      for (const course of params.courses) {
        const names = (course.faculty || "").split(/\s*\/\s*/);
        const ids = (course.employeeId || "").split(/\s*\/\s*/);
        names.forEach((name, index) => {
          addFaculty({ name, employeeId: ids[index] || (ids.length === 1 ? ids[0] : undefined) });
        });
      }

      for (const half of expandCourseHalves(params.courses)) {
        const alternatives = sameSlotFacultyAlternatives(
          half.code,
          half.slots,
          { faculty: half.faculty, employeeId: half.employeeId },
          params.masterCourses ?? [],
        );
        for (const alternative of alternatives) {
          addFaculty({ employeeId: alternative.ERP_ID, name: alternative.FACULTY });
        }
      }

      preparedParams = {
        ...params,
        vitfacEnabled,
        facultyReviews: vitfacEnabled
          ? [...faculty.values()].flatMap((entry) => {
              const review = vitfac.getFacultyReview(entry);
              return review ? [{ ...entry, reviews: review.reviews, wPct: review.wPct, metrics: review.metrics }] : [];
            })
          : [],
      };
    }

    const { buildFormDossierPdfInWorker } = await import("./pdfWorkerBridge");
    const workerBuffer = await buildFormDossierPdfInWorker(preparedParams);
    if (workerBuffer) {
      return workerBuffer;
    }
  } catch (error) {
    console.warn("[FormDossier] Worker setup failed; falling back to inline PDF generation:", error);
  }
  return renderFormDossierPdf(preparedParams);
}

/**
 * Build the print-friendly dossier and hand it to the browser as a download.
 */
export async function downloadPrintDossierPdf(params: PrintDossierParams): Promise<void> {
  const buffer = await createPrintDossierPdf(params);
  const blob = new Blob([buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const cleanName = (params.timetableName || "Timetable").replace(/[^a-zA-Z0-9_-]/g, "_");
  link.href = url;
  link.download = `${cleanName}_FFCS_Print_Dossier.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL?.(url), 2000);
}
