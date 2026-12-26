import { useState, useEffect, useMemo } from "react";
import { useAtomValue } from "jotai";
import { attendanceDataAtom } from "@/store/dataAtoms";
import { withRegisteredCourseFallback } from "@/lib/registeredCourses";
import { getQBankCourses } from "@/lib/qbankApi";
import { QBankCourse } from "@/types/qbank.types";

export function useQBankCourses(allGradesData: any, marksData: any) {
  const attendanceData = useAtomValue(attendanceDataAtom) as { attendance?: unknown[] } | null;
  const [courses, setCourses] = useState<QBankCourse[]>([]);
  const [globalCourses, setGlobalCourses] = useState<QBankCourse[]>([]);
  const [globalCoursesLoading, setGlobalCoursesLoading] = useState(false);

  // Fetch global approved courses
  useEffect(() => {
    setGlobalCoursesLoading(true);
    getQBankCourses()
      .then((d) => {
        if ((d as any).success) setGlobalCourses((d as any).data);
      })
      .catch((err) => console.error("Failed to fetch global courses:", err))
      .finally(() => setGlobalCoursesLoading(false));
  }, []);

  // Extract courses from grades data and marks data
  useEffect(() => {
    const uniqueCourses = new Map<string, string>();

    // Add past courses from allGradesData
    if (allGradesData && allGradesData.grades) {
      const gradesArr = Array.isArray(allGradesData.grades)
        ? allGradesData.grades
        : Object.values(allGradesData.grades);

      gradesArr.forEach((sem: any) => {
        const courseList = sem?.grades ?? sem?.courseGrades ?? sem?.courses ?? [];
        const items = Array.isArray(courseList) ? courseList : Object.values(courseList);
        items.forEach((course: any) => {
          const code = course.courseCode ?? course.code;
          const title = course.courseTitle ?? course.title ?? code;
          if (code) uniqueCourses.set(code, title);
        });
      });
    }

    // Owner (2026-12-20): an account early in a new term showed "No courses
    // found". Grade history can come as effectiveGrades only, and this
    // term's marks are empty until CAT 1; read both of those, plus this
    // term's attendance (or registration).
    const effective = allGradesData?.effectiveGrades;
    if (Array.isArray(effective)) {
      effective.forEach((eg: any) => {
        const code = eg?.courseCode;
        if (code && !uniqueCourses.has(code)) uniqueCourses.set(code, eg?.courseTitle ?? eg?.basketTitle ?? code);
      });
    }
    withRegisteredCourseFallback(attendanceData?.attendance).forEach((row: any) => {
      const code = row?.courseCode;
      if (code && !uniqueCourses.has(code)) uniqueCourses.set(code, row?.courseTitle ?? row?.courseName ?? code);
    });

    // Add current semester courses from marksData
    if (marksData && marksData.courses && Array.isArray(marksData.courses)) {
      marksData.courses.forEach((course: any) => {
        const code = course?.classId?.split("_")[0] ?? course?.courseCode ?? course?.code;
        const title = course?.courseTitle ?? course?.title ?? code;
        if (code && !uniqueCourses.has(code)) {
          uniqueCourses.set(code, title);
        }
      });
    }

    if (uniqueCourses.size > 0) {
      setCourses(Array.from(uniqueCourses).map(([code, title]) => ({ code, title })));
    }
  }, [allGradesData, marksData, attendanceData]);

  const termCodes = useMemo(
    () =>
      new Set<string>(
        withRegisteredCourseFallback(attendanceData?.attendance)
          .map((row: any) => row?.courseCode)
          .filter(Boolean),
      ),
    [attendanceData],
  );
  return { courses, globalCourses, globalCoursesLoading, termCodes };
}
