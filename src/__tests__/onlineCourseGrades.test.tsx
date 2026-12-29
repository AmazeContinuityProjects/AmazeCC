import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import MarksPredictorTab from "../components/custom/exams/MarksPredictorTab";
import { buildEnrolledCourses } from "../components/custom/exams/marks-predictor/useCoursePredictionScope";
import { findReleasedOnlineGrade, isOnlineCourse } from "../lib/onlineCourseGrades";
import { predictGpa } from "../lib/predictorGpa";

const SEM = "CH20262701";
/** Stable identity: the tab's inline default would re-run its stats effect every render. */
const noStats = {};

/** How the API reports a timetable course with no attendance row. */
const nptelAttendance = {
  courseCode: "BCSE355L(T)",
  courseTitle: "BCSE355L - Cloud Computing ( Online Course )",
  courseType: null,
  slotName: "NILL",
  credits: "3.0",
  classId: "CH1",
};

const gradeRow = (over: Record<string, unknown> = {}) => ({
  courseCode: "BCSE355L",
  courseTitle: "Cloud Computing",
  courseType: "Online Course",
  grandTotal: "84",
  grade: "A",
  courseId: null,
  ...over,
});

const gradesFor = (...rows: unknown[]) => ({ [SEM]: { gpa: null, grades: rows } });
const roster = (grades: unknown, attendance: any[] = [nptelAttendance], semesterId = SEM) =>
  buildEnrolledCourses({ courses: [] }, attendance, [], { grades, semesterId });

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("released online course grades", () => {
  it("recognises an online course from its type or its timetable title", () => {
    expect(isOnlineCourse("Online Course")).toBe(true);
    expect(isOnlineCourse("OC")).toBe(true);
    expect(isOnlineCourse(null, nptelAttendance.courseTitle)).toBe(true);
    expect(isOnlineCourse("Theory Only", "Social Networks")).toBe(false);
  });

  it("attaches the released grade to the enrolled course", () => {
    const [course] = roster(gradesFor(gradeRow()));
    expect(course).toMatchObject({
      courseCode: "BCSE355L",
      courseTitle: "Cloud Computing",
      courseType: "Online Course",
      credits: 3,
      releasedGrade: { letter: "A", total: 84, inPublishedCgpa: false },
    });
  });

  it("leaves the course to the predictor until a grade is out", () => {
    for (const grade of ["", "N", "-"]) {
      expect(roster(gradesFor(gradeRow({ grade })))[0].releasedGrade).toBeUndefined();
    }
  });

  it("never locks a regular course, even when its grade is published", () => {
    const theory = { courseCode: "BCSE302L", courseTitle: "DBMS", courseType: "Theory Only", credits: "3" };
    const row = gradeRow({ courseCode: "BCSE302L", courseTitle: "DBMS", courseType: "Theory Only" });
    const [course, ...rest] = roster(gradesFor(row), [theory]);
    expect(course.releasedGrade).toBeUndefined();
    expect(rest).toHaveLength(0);
  });

  it("ignores online courses graded in another semester", () => {
    const grades = { CH20252601: { gpa: null, grades: [gradeRow({ courseCode: "BCHY102N" })] } };
    const courses = roster(grades);
    expect(courses.map((c) => c.courseCode)).toEqual(["BCSE355L"]);
    expect(courses[0].releasedGrade).toBeUndefined();
  });

  it("adds a course that only the grade view lists, without guessing its credits", () => {
    expect(roster(gradesFor(gradeRow()), [])[0].credits).toBe(0);
    expect(roster(gradesFor(gradeRow({ creditsEarned: "2.0" })), [])[0].credits).toBe(2);
  });

  it("falls back to a Grade History row that no semester view listed", () => {
    const grades = { __unmapped_effective__: { grades: [gradeRow({ courseType: "OC", creditsEarned: "3.0" })] } };
    expect(findReleasedOnlineGrade(grades, SEM, { courseCode: "BCSE355L", courseType: "Online Course" })).toMatchObject(
      { letter: "A", inPublishedCgpa: true },
    );
  });
});

describe("predictGpa with a released grade", () => {
  const cgpa = { cgpa: "8.00", creditsEarned: "40" };

  it("counts it in the SGPA but not twice in the CGPA", () => {
    const gpa = predictGpa([{ credits: 3, optimal: "S", maximisable: "S", inPublishedCgpa: true }], cgpa);
    expect(gpa.optimalSgpa).toBe(10);
    expect(gpa.optimalCgpa).toBe(8);
    expect(gpa.optimalCgpaIsAnchor).toBe(true);
  });

  it("projects it when the published CGPA does not contain it yet", () => {
    expect(predictGpa([{ credits: 10, optimal: "S", maximisable: "S" }], cgpa).optimalCgpa).toBe(8.4);
  });
});

describe("MarksPredictorTab", () => {
  it("shows the released grade in the list, the SGPA and the course page", () => {
    render(
      <MarksPredictorTab
        marksData={{ courses: [], cgpa: {} }}
        marksStats={noStats}
        attendance={[nptelAttendance]}
        allGradesData={{ grades: gradesFor(gradeRow()) }}
        semesterId={SEM}
      />,
    );
    expect(screen.getByText("9.00")).toBeTruthy();
    expect(screen.getByText("released")).toBeTruthy();

    fireEvent.click(screen.getByText("Cloud Computing"));
    expect(screen.getByText("Official grade")).toBeTruthy();
    // Once in the list row, once on the course page.
    expect(screen.getAllByText("84")).toHaveLength(2);
    expect(screen.queryByText("Target grade & FAT solver")).toBeNull();
  });
});
