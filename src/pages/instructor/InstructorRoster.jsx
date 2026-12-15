import { useState } from "react";
import { Box, Alert, Typography } from "@mui/material";
import AddStudentDialog from "../../components/ui/AddStudentDialog";
import StudentProfileModal from "../../components/ui/StudentProfileModal";
import ImportRosterDialog from "../../components/ui/roster/ImportRosterDialog";
import RosterHeader from "../../components/ui/roster/RosterHeader";
import RosterStatsSection from "../../components/ui/roster/RosterStatsSection";
import RosterSearchBar from "../../components/ui/roster/RosterSearchBar";
import StudentsTable from "../../components/ui/roster/StudentsTable";
import StudentActionsMenu from "../../components/ui/roster/StudentActionsMenu";
import {
  getStudentStats,
  filterStudents,
  calculateClassStats,
  exportRosterCSV,
} from "../../utils/rosterUtils";
import { useAppRuntime } from "../../hooks/useAppRuntime.js";

export default function InstructorRoster() {
  const { courseState, courseActions } = useAppRuntime();
  const { activeCourseId, gradebookByCourse, assignmentsByCourse, courses } = courseState;

  const [searchQuery, setSearchQuery] = useState("");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [menuStudent, setMenuStudent] = useState(null);

  // Get current course data
  const activeCourse = courses.find((c) => c.id === activeCourseId);
  const students = gradebookByCourse[activeCourseId] || [];
  const assignments = assignmentsByCourse[activeCourseId] || [];

  // Filter and calculate stats
  const filteredStudents = filterStudents(students, searchQuery);
  const { totalStudents, averageClassGrade, studentsAtRisk } =
    calculateClassStats(students, assignments);
  const getRosterStudentStats = (student) =>
    getStudentStats(student, assignments);

  // Handlers
  const handleAddStudent = (studentData) =>
    courseActions.addStudentToCourse?.(activeCourseId, studentData);

  const handleStudentClick = (student) => {
    setSelectedStudent(student);
    setProfileModalOpen(true);
  };

  const handleRemoveStudent = async (studentId) => {
    if (
      window.confirm(
        "Are you sure you want to remove this student from the course? This will delete all their grades."
      )
    ) {
      await courseActions.removeStudentFromCourse?.(activeCourseId, studentId);
    }
    setMenuAnchor(null);
  };

  const handleExportRoster = () => {
    exportRosterCSV(filteredStudents, activeCourse?.code, assignments);
  };

  const handleImportRoster = async (studentsToImport) => {
    try {
      await courseActions.bulkAddStudents?.(activeCourseId, studentsToImport, students);
    } catch (error) {
      console.error("Failed to import roster:", error);
    } finally {
      setImportDialogOpen(false);
    }
  };

  const handleMenuClick = (event, student) => {
    event.stopPropagation();
    setMenuAnchor(event.currentTarget);
    setMenuStudent(student);
  };

  const handleToggleRole = async (student, newRole) => {
    const normalizedRole = String(newRole).toLowerCase() === "ta" ? "ta" : "student";
    try {
      await courseActions.updateStudentRole?.(activeCourseId, student.id, normalizedRole, gradebookByCourse[activeCourseId] || []);
      setSelectedStudent((prev) =>
        prev?.id === student.id ? { ...prev, role: normalizedRole } : prev
      );
    } catch (err) {
      console.error("Failed to update role:", err);
    }
  };

  const enrollmentClosed = activeCourse?.status === "past";
  const isInstructor = activeCourse?.role === "instructor";

  // Show message if no active course
  if (!activeCourseId) {
    return (
      <Box sx={{ width: "100%", maxWidth: "100%" }}>
        <Typography variant="h4" component="h1" fontWeight={600} mb={2}>
          Course Roster
        </Typography>
        <Alert severity="info">
          Please select a course to view and manage students.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%", maxWidth: "100%" }}>
      {/* Header */}
      <RosterHeader
        courseCode={activeCourse?.code}
        onAddStudent={enrollmentClosed ? undefined : () => setAddDialogOpen(true)}
        onImport={enrollmentClosed ? undefined : () => setImportDialogOpen(true)}
        onExport={handleExportRoster}
      />

      {/* Stats Cards */}
      <RosterStatsSection
        totalStudents={totalStudents}
        averageGrade={averageClassGrade}
        studentsAtRisk={studentsAtRisk}
        courseCode={activeCourse?.code}
      />

      {/* Search Bar */}
      <RosterSearchBar value={searchQuery} onChange={setSearchQuery} />

      {/* Students Table */}
      <StudentsTable
        students={filteredStudents}
        onStudentClick={handleStudentClick}
        onMenuClick={handleMenuClick}
        onAddStudent={enrollmentClosed ? undefined : () => setAddDialogOpen(true)}
        getStudentStats={getRosterStudentStats}
        searchQuery={searchQuery}
      />

      {/* Context Menu */}
      <StudentActionsMenu
        anchorEl={menuAnchor}
        student={menuStudent}
        onClose={() => setMenuAnchor(null)}
        onViewProfile={handleStudentClick}
        onRemoveStudent={handleRemoveStudent}
      />

      {/* Add Student Dialog */}
      <AddStudentDialog
        open={addDialogOpen}
        onClose={() => setAddDialogOpen(false)}
        onSubmit={handleAddStudent}
      />

      {/* Import Roster Dialog */}
      <ImportRosterDialog
        open={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
        onImport={handleImportRoster}
      />

      {/* Student Profile Modal */}
      <StudentProfileModal
        open={profileModalOpen}
        onClose={() => {
          setProfileModalOpen(false);
          setSelectedStudent(null);
        }}
        student={selectedStudent}
        assignments={assignments}
        canToggleRole={isInstructor}
        canEditAccommodations={isInstructor}
        onToggleRole={handleToggleRole}
      />

    </Box>
  );
}
