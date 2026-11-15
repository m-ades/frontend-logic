import { useState } from "react";
import { Box, Typography, Button, Alert } from "@mui/material";
import PsychologyIcon from "@mui/icons-material/Psychology";
import { Import, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { calculateAssignmentAverage } from "../../context/CoursesContext";
import { excludeNonStudents } from "../../utils/GradebookUtils";
import AssignmentTable from "./AssignmentTable";
import AssignmentFormDialog from "./AssignmentFormDialog";
import AssignmentContextMenu from "./AssignmentContextMenu";
import ImportAssignmentDialog from "./assignments/ImportAssignmentDialog";
import { sortAssignmentsBySubchapter } from "../../utils/assignmentSort.js";
import { getStatusColor, getStatusText, enhanceItems } from "../../utils/assignmentStatus";
import { useAppRuntime } from "../../hooks/useAppRuntime.js";
import { hasInstructorAccess } from "../../utils/auth.js";
import { getCurrentEasternDate } from "../../utils/easternTime.js";

const KINDS = {
  assignment: {
    noun: "Assignment",
    title: "Assignments",
    itemsKey: "assignmentsByCourse",
    noCourse: "Please select a course to view and manage assignments.",
    subtitle: "Create and manage course assignments",
    deleteConfirm: "Are you sure you want to delete this assignment?",
    pickActions: (a) => ({
      create: a.createAssignment,
      update: a.updateAssignment,
      toggleLock: a.toggleAssignmentLock,
      togglePublish: a.toggleAssignmentPublish,
      duplicate: a.duplicateAssignment,
      delete: a.deleteAssignment,
    }),
    empty: {
      title: "No assignments yet",
      description: "Create your first assignment to get started",
      buttonText: "Create Assignment",
    },
  },
  practice: {
    noun: "Practice",
    title: "Practice",
    itemsKey: "practicesByCourse",
    noCourse: "Please select a course to view and manage practice assignments.",
    subtitle: "Create practice assignments that don't count towards grades",
    deleteConfirm: "Are you sure you want to delete this practice assignment?",
    pickActions: (a) => ({
      create: a.createPractice,
      update: a.updatePractice,
      toggleLock: a.togglePracticeLock,
      togglePublish: a.togglePracticePublish,
      duplicate: a.duplicatePractice,
      delete: a.deletePractice,
    }),
    empty: {
      title: "No practice assignments yet",
      description: "Create your first practice assignment to help students learn",
      buttonText: "Create Practice",
    },
  },
};

/*
the instructor list for graded assignments or practice with create, edit and menu actions
assignments also carry due dates and grades, extra dialogs come in as children
*/
export default function CourseActivityPage({ kind, tableProps, menuProps, children }) {
  const { courseState, courseActions, assignmentPath, practicePath, isSandbox, user } = useAppRuntime();
  const { activeCourseId, gradebookByCourse, courses } = courseState;
  const navigate = useNavigate();
  const config = KINDS[kind];
  const isAssignment = kind === "assignment";
  const actions = config.pickActions(courseActions);

  const blankForm = () => ({
    name: "",
    publishDate: "",
    publishTime: "00:00",
    ...(isAssignment && { dueDate: getCurrentEasternDate(), dueTime: "23:59" }),
    chapter: 1,
    subchapter: isAssignment ? "" : 1,
    isLocked: true,
    groupQuestionsByType: false,
  });

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [menuItem, setMenuItem] = useState(null);
  const [formData, setFormData] = useState(blankForm);
  const [importOpen, setImportOpen] = useState(false);

  const activeCourse = courses.find((c) => c.id === activeCourseId);
  const canImport = !isSandbox && hasInstructorAccess(user, activeCourse?.role);
  const items = sortAssignmentsBySubchapter(courseState[config.itemsKey][activeCourseId] || []);
  const gradebook = isAssignment ? gradebookByCourse[activeCourseId] || [] : [];
  const students = excludeNonStudents(gradebook);
  const rows = enhanceItems(items, activeCourse, gradebook, !isAssignment).map((item) => (
    isAssignment
      ? {
          ...item,
          averageGrade: calculateAssignmentAverage(item.id, students),
          submissions: students.filter((student) => Boolean(student.submittedAssignments?.[item.id])).length,
        }
      : item
  ));
  // practice links carry the list to return to and assignments open only outside the sandbox
  const navigationState = isAssignment ? undefined : { returnTo: practicePath };

  // course actions may be sync or async so they are awaited inside a try
  const attempt = async (what, run) => {
    try {
      await run();
    } catch (error) {
      console.error(`Failed to ${what}`, error);
    }
  };

  const handleCreateOpen = (event) => {
    event?.currentTarget?.blur?.();
    setFormData(blankForm());
    setCreateDialogOpen(true);
  };

  const handleCreateSubmit = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const created = await actions.create?.(activeCourseId, formData);
      setCreateDialogOpen(false);
      if (created?.id && !(isAssignment && isSandbox)) {
        navigate(assignmentPath(created.id), navigationState && { state: navigationState });
      }
    } catch (error) {
      console.error(`Failed to create ${kind}`, error);
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditOpen = (item) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      // locked items keep a schedule
      publishDate: item.isLocked ? item.publishDate || "" : "",
      publishTime: item.publishTime || "00:00",
      ...(isAssignment && {
        dueDate: item.dueDate || getCurrentEasternDate(),
        dueTime: item.dueTime || "23:59",
      }),
      chapter: item.chapter || 1,
      subchapter: item.subchapter || (isAssignment ? "" : 1),
      isLocked: item.isLocked ?? false,
      groupQuestionsByType: item.groupQuestionsByType ?? false,
    });
    setEditDialogOpen(true);
  };

  const handleEditSubmit = () => attempt(`update ${kind}`, async () => {
    await actions.update?.(activeCourseId, selectedItem.id, formData);
    setEditDialogOpen(false);
    setSelectedItem(null);
  });

  const toggle = (run, what) => (itemId) => {
    const item = items.find((entry) => entry.id === itemId);
    if (item) attempt(what, () => run?.(activeCourseId, itemId, item));
  };

  const handleDuplicate = (item) => attempt(`duplicate ${kind}`, () => actions.duplicate?.(activeCourseId, item));

  const handleDelete = (itemId) => {
    if (window.confirm(config.deleteConfirm)) attempt(`delete ${kind}`, () => actions.delete?.(activeCourseId, itemId));
  };

  if (!activeCourseId) {
    return (
      <Box sx={{ width: "100%", maxWidth: "100%" }}>
        <Typography variant="h4" component="h1" fontWeight={600} mb={2}>
          {config.title}
        </Typography>
        <Alert severity="info">{config.noCourse}</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%", maxWidth: "100%" }}>
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
          mb: 3,
          gap: 2,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            component="h1"
            fontWeight={600}
            sx={isAssignment ? undefined : { display: "flex", alignItems: "center", gap: 1 }}
          >
            {!isAssignment && <PsychologyIcon sx={{ fontSize: 32 }} />}
            {config.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {activeCourse?.code} - {config.subtitle}
          </Typography>
        </Box>
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            gap: 1,
            width: { xs: "100%", sm: "auto" },
          }}
        >
          {canImport && (
            <Button
              variant="outlined"
              startIcon={<Import size={20} />}
              onClick={(event) => {
                event.currentTarget.blur();
                setImportOpen(true);
              }}
            >
              Import {config.noun}
            </Button>
          )}
          <Button variant="contained" startIcon={<Plus size={20} />} onClick={handleCreateOpen}>
            Create {config.noun}
          </Button>
        </Box>
      </Box>

      <AssignmentTable
        items={rows}
        type={kind}
        getItemPath={(item) => assignmentPath(item.id)}
        navigationState={navigationState}
        onToggleLock={toggle(actions.toggleLock, "toggle lock")}
        onTogglePublish={toggle(actions.togglePublish, "toggle publish")}
        onMenuOpen={(e, item) => {
          setMenuAnchor(e.currentTarget);
          setMenuItem(item);
        }}
        onCreate={handleCreateOpen}
        emptyMessage={config.empty}
        getStatusColor={getStatusColor}
        getStatusText={getStatusText}
        {...tableProps}
      />

      <AssignmentContextMenu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        item={menuItem}
        builderPath={menuItem ? assignmentPath(menuItem.id) : undefined}
        navigationState={navigationState}
        onEdit={handleEditOpen}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
        {...menuProps}
      />

      {canImport && (
        <ImportAssignmentDialog
          open={importOpen}
          onClose={() => setImportOpen(false)}
          kind={isAssignment ? undefined : "practice"}
        />
      )}

      <AssignmentFormDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateSubmit}
        formData={formData}
        setFormData={setFormData}
        isSubmitting={isCreating}
        mode="create"
        type={kind}
      />

      <AssignmentFormDialog
        open={editDialogOpen}
        onClose={() => {
          setEditDialogOpen(false);
          setSelectedItem(null);
        }}
        onSubmit={handleEditSubmit}
        formData={formData}
        setFormData={setFormData}
        mode="edit"
        type={kind}
      />

      {children}
    </Box>
  );
}
