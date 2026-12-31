import { getTypedStorageItem } from "@/lib/storage";

export function loadFrozenPastSemesters(allGradesData: any) {
  if (!allGradesData?.grades) return {};

  let pastSemesters: string[] = [];
  if (Array.isArray(allGradesData.grades)) {
    pastSemesters = allGradesData.grades
      .map((sem: any) => sem.semesterSubId || sem.semSubId || sem.semesterId)
      .filter(Boolean);
  } else {
    pastSemesters = Object.keys(allGradesData.grades);
  }

  const frozenData: Record<string, { attendance: any; marks: any }> = {};

  for (const semId of pastSemesters) {
    if (semId === "Current" || semId === "curriculum" || semId === "effectiveGrades") continue;

    const attKey = `frozen_att_${semId}`;
    const marksKey = `frozen_marks_${semId}`;

    const attData = getTypedStorageItem(attKey as any);
    const marksData = getTypedStorageItem(marksKey as any);

    if (attData || marksData) {
      try {
        frozenData[semId] = {
          attendance: attData || null,
          marks: marksData || null,
        };
      } catch (e) {
        console.error(`Failed to parse frozen data for ${semId}`);
      }
    }
  }

  return frozenData;
}
