import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useMemo } from "react";
import { instructorSidebarLinks, studentSidebarLinks } from "./sidebarLinks.jsx";
import { AppRuntimeProvider } from "../../context/AppRuntimeContext.jsx";
import { useSandbox } from "../../context/SandboxContext.jsx";
import { useInstructorSandbox } from "../../context/InstructorSandboxContext.jsx";
import ShellFrame from "./ShellFrame.jsx";
import {
  buildBreadcrumbInfo,
  buildRuntimePaths,
  remapRoutePath,
} from "../../runtime/sandboxRuntime.js";
import { isTextbookAvailable } from "../textbook/textbookAvailability.js";

const STUDENT_SANDBOX_PREFIX = "/sandbox/student";
const INSTRUCTOR_SANDBOX_PREFIX = "/sandbox/instructor";
const sandboxSidebarLabels = new Set(["Dashboard", "Assignments", "Practice", "Textbook", "Grades"]);
const remapInstructorPath = (path) => remapRoutePath(path, "", INSTRUCTOR_SANDBOX_PREFIX);

// both sandbox roles share this runtime and add their own store and course actions
const buildSandboxRuntime = (routeKind, runtimePaths, user, courseState, { courseActions, ...stores }) => ({
  mode: "sandbox",
  ...runtimePaths,
  isSandbox: true,
  getBreadcrumbInfo: (pathname, returnTo) => buildBreadcrumbInfo(pathname, {
    routeKind,
    routePrefix: runtimePaths.routePrefix,
    stripPrefix: runtimePaths.routePrefix,
    returnTo,
  }),
  storageScope: "session",
  user,
  courses: courseState.courses,
  activeCourseId: courseState.activeCourseId,
  sandbox: null,
  instructorSandbox: null,
  ...stores,
  courseState,
  courseActions: {
    initializeCourses: async () => undefined,
    resetCourses: async () => undefined,
    setAssignments: () => undefined,
    setPractices: () => undefined,
    setGradebook: () => undefined,
    ...courseActions,
  },
});

function SandboxFrame({ children, runtimeValue, sidebarStructure }) {
  const location = useLocation();
  const navigate = useNavigate();
  const activeCourse = runtimeValue?.courseState?.courses?.find(
    (course) => course.id === runtimeValue?.courseState?.activeCourseId
  );
  const logicSystem = activeCourse?.logicSystem ?? activeCourse?.logic_system;
  const textbookRoute = /\/textbook(?:-links)?(?:\/|$)/.test(location.pathname);
  const pageContent = textbookRoute && !isTextbookAvailable(logicSystem)
    ? <Navigate to={`${runtimeValue.routePrefix}/dashboard`} replace />
    : children;

  return (
    <AppRuntimeProvider value={runtimeValue}>
      <ShellFrame
        location={location}
        sidebarStructure={sidebarStructure}
        onSignOut={() => navigate("/")}
        onOpenSettings={undefined}
        logicSystem={logicSystem}
      >
        {pageContent}
      </ShellFrame>
    </AppRuntimeProvider>
  )
}

export default function SandboxLayout({ children }) {
  const sandbox = useSandbox();
  const runtimePaths = useMemo(
    () => buildRuntimePaths("student", STUDENT_SANDBOX_PREFIX),
    []
  );

  const courseState = useMemo(() => ({
    courses: sandbox.courses,
    activeCourseId: sandbox.activeCourseId,
    assignmentsByCourse: {
      [sandbox.activeCourseId]: sandbox.assignments,
    },
    practicesByCourse: {
      [sandbox.activeCourseId]: sandbox.practices,
    },
    gradebookByCourse: {},
    loading: false,
    error: null,
    initialized: true,
  }), [sandbox.activeCourseId, sandbox.assignments, sandbox.courses, sandbox.practices]);

  const runtimeValue = useMemo(() => buildSandboxRuntime("student", runtimePaths, sandbox.user, courseState, {
    sandbox,
    courseActions: {
      setActiveCourse: sandbox.setActiveCourseId,
      addNewCourse: async () => undefined,
    },
  }), [courseState, runtimePaths, sandbox]);

  const sidebarStructure = studentSidebarLinks
    .filter((item) => sandboxSidebarLabels.has(item.label))
    .map((item) => ({
      ...item,
      link: remapRoutePath(item.link, "", STUDENT_SANDBOX_PREFIX),
    }));

  return (
    <SandboxFrame runtimeValue={runtimeValue} sidebarStructure={sidebarStructure}>
      {children}
    </SandboxFrame>
  );
}
export function InstructorSandboxLayout({ children }) {
  const sandbox = useInstructorSandbox();
  const runtimePaths = useMemo(
    () => buildRuntimePaths("instructor", INSTRUCTOR_SANDBOX_PREFIX),
    []
  );

  const runtimeValue = useMemo(() => buildSandboxRuntime("instructor", runtimePaths, sandbox.user, sandbox.courseState, {
    instructorSandbox: sandbox,
    courseActions: {
      setActiveCourse: sandbox.setActiveCourseId,
      addNewCourse: sandbox.addNewCourse,
      createAssignment: sandbox.createAssignment,
      updateAssignment: sandbox.updateAssignment,
      toggleAssignmentLock: sandbox.toggleAssignmentLock,
      toggleAssignmentPublish: sandbox.toggleAssignmentPublish,
      duplicateAssignment: sandbox.duplicateAssignment,
      deleteAssignment: sandbox.deleteAssignment,
      updateAssignmentDueDate: sandbox.updateAssignmentDueDate,
      createPractice: sandbox.createPractice,
      updatePractice: sandbox.updatePractice,
      togglePracticeLock: sandbox.togglePracticeLock,
      togglePracticePublish: sandbox.togglePracticePublish,
      duplicatePractice: sandbox.duplicatePractice,
      deletePractice: sandbox.deletePractice,
      updateCourseSettings: sandbox.updateCourseSettings,
      saveCourseSettings: sandbox.updateCourseSettings,
      toggleArchiveCourse: sandbox.toggleArchiveCourse,
      addStudentToCourse: sandbox.addStudent,
      bulkAddStudents: sandbox.bulkAddStudents,
      removeStudentFromCourse: sandbox.removeStudent,
      updateStudentRole: sandbox.updateStudentRole,
      getAccommodations: sandbox.getAccommodations,
      saveAccommodations: sandbox.saveAccommodations,
      getDeadlines: sandbox.getDeadlines,
      saveDeadline: sandbox.saveDeadline,
      getAssignmentExtensions: sandbox.getAssignmentExtensions,
      saveClasswideExtension: sandbox.saveClasswideExtension,
      getAssignmentSubmissions: sandbox.getAssignmentSubmissions,
      getQuestionAttemptOverrides: sandbox.getQuestionAttemptOverrides,
      saveQuestionAttemptOverride: sandbox.saveQuestionAttemptOverride,
      updateAssignmentQuestion: sandbox.updateAssignmentQuestion,
      loadInstructorDashboard: async (courseId) => {
        const snapshot = sandbox.dashboardAnalyticsByCourse?.[courseId];
        return {
          analytics: snapshot?.analytics || { gradeSummary: null, assignmentStats: [], timeByCategory: [] },
          gradebookSummary: snapshot?.gradebookSummary || [],
        };
      },
    },
  }), [runtimePaths, sandbox]);

  const sidebarStructure = instructorSidebarLinks
    .filter((item) => item.label !== "Contact")
    .map((item) => ({
      ...item,
      link: remapInstructorPath(item.link),
    }));

  return (
    <SandboxFrame runtimeValue={runtimeValue} sidebarStructure={sidebarStructure}>
      {children}
    </SandboxFrame>
  );
}
