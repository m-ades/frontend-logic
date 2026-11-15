import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@mui/material";
import { fetchCourseGradebook } from "../../context/CoursesContext";
import CourseActivityPage from "../../components/ui/CourseActivityPage";
import ClasswideExtensionDialog from "../../components/ui/assignments/ClasswideExtensionDialog";
import AssignmentExtensionsDialog from "../../components/ui/assignments/AssignmentExtensionsDialog";
import AssignmentSubmissionsDialog from "../../components/ui/assignments/AssignmentSubmissionsDialog";
import { useAppRuntime } from "../../hooks/useAppRuntime.js";
import {
  getCurrentEasternDate,
  toEasternIso,
} from "../../utils/easternTime.js";

// graded assignments add due dates, extensions and submissions to the shared course list
export default function InstructorAssignments() {
  const { courseState, courseActions, isSandbox } = useAppRuntime();
  const { activeCourseId } = courseState;
  const queryClient = useQueryClient();
  const [dueDateDialogOpen, setDueDateDialogOpen] = useState(false);
  const [dueDateEditAssignment, setDueDateEditAssignment] = useState(null);
  const [dueDateForm, setDueDateForm] = useState({ dueDate: "", dueTime: "23:59" });
  const hasValidDueDateEdit = !dueDateForm.dueDate || Boolean(toEasternIso(
    dueDateForm.dueDate,
    dueDateForm.dueTime || "23:59"
  ));
  const [extensionAssignment, setExtensionAssignment] = useState(null);
  const [classwideOpen, setClasswideOpen] = useState(false);
  const [extensionsListOpen, setExtensionsListOpen] = useState(false);
  const [classwideForm, setClasswideForm] = useState({
    dueDate: "",
    dueTime: "23:59",
    reason: "",
  });
  const [classwideSaving, setClasswideSaving] = useState(false);
  const [classwideError, setClasswideError] = useState("");
  const [submissionsAssignment, setSubmissionsAssignment] = useState(null);
  const [submissionsOpen, setSubmissionsOpen] = useState(false);

  const handleEditDueDateOpen = (assignment) => {
    setDueDateEditAssignment(assignment);
    setDueDateForm({
      dueDate: assignment.dueDate || getCurrentEasternDate(),
      dueTime: assignment.dueTime || "23:59",
    });
    setDueDateDialogOpen(true);
  };

  const handleEditDueDateSubmit = async () => {
    if (!dueDateEditAssignment?.id || !dueDateForm.dueDate) return;
    try {
      await courseActions.updateAssignmentDueDate?.(
        activeCourseId,
        dueDateEditAssignment.id,
        dueDateForm.dueDate,
        dueDateForm.dueTime || "23:59"
      );
      setDueDateDialogOpen(false);
      setDueDateEditAssignment(null);
    } catch (error) {
      console.error("Failed to update due date", error);
    }
  };

  const loadAssignmentExtensions = useCallback(
    (assignmentId) =>
      courseActions.getAssignmentExtensions?.(assignmentId) ?? Promise.resolve([]),
    [courseActions]
  );

  const handleOpenClasswideExtension = (assignment) => {
    if (!assignment?.id) return;
    setExtensionAssignment(assignment);
    setClasswideForm({
      dueDate: assignment.dueDate || getCurrentEasternDate(),
      dueTime: assignment.dueTime || "23:59",
      reason: "",
    });
    setClasswideError("");
    setClasswideOpen(true);
  };

  const handleOpenExtensionsList = (assignment) => {
    if (!assignment?.id) return;
    setExtensionAssignment(assignment);
    setExtensionsListOpen(true);
  };

  const handleClasswideSubmit = async () => {
    if (classwideSaving || !extensionAssignment?.id || !classwideForm.dueDate) return;
    const iso = toEasternIso(classwideForm.dueDate, classwideForm.dueTime || "23:59");
    if (!iso) {
      setClasswideError("Choose a valid date and time.");
      return;
    }
    if (typeof courseActions.saveClasswideExtension !== "function") {
      setClasswideError("Classwide extensions are not available.");
      return;
    }
    setClasswideSaving(true);
    setClasswideError("");
    try {
      const result = await courseActions.saveClasswideExtension(extensionAssignment.id, {
        extendedDueDate: iso,
        reason: classwideForm.reason?.trim().slice(0, 500) || null,
      });
      if ((result?.total ?? 0) === 0) {
        setClasswideError("No enrolled students to extend.");
        return;
      }
      // best-effort refresh, grant already succeeded
      if (!isSandbox) {
        await queryClient.invalidateQueries({ queryKey: ["student-deadline", activeCourseId] });
        try {
          const freshGradebook = await fetchCourseGradebook(activeCourseId);
          courseActions.setGradebook?.(activeCourseId, freshGradebook);
        } catch (refreshError) {
          console.error("Failed to refresh gradebook after classwide extension", refreshError);
        }
      }
      setClasswideOpen(false);
      setExtensionsListOpen(true);
    } catch (error) {
      setClasswideError(error?.message || "Failed to apply classwide extension.");
    } finally {
      setClasswideSaving(false);
    }
  };

  const loadAssignmentSubmissions = useCallback(
    (assignmentId) =>
      courseActions.getAssignmentSubmissions?.(assignmentId) ?? Promise.resolve([]),
    [courseActions]
  );

  // for worksheet-consistent problem numbering
  const loadAssignmentQuestions = useCallback(
    (assignmentId) =>
      courseActions.getAssignmentQuestions?.(assignmentId) ?? Promise.resolve([]),
    [courseActions]
  );

  const handleOpenSubmissions = (assignment) => {
    if (!assignment?.id) return;
    setSubmissionsAssignment(assignment);
    setSubmissionsOpen(true);
  };

  return (
    <CourseActivityPage
      kind="assignment"
      tableProps={{ onEditDueDate: handleEditDueDateOpen }}
      menuProps={{
        onClasswideExtension: handleOpenClasswideExtension,
        onViewExtensions: handleOpenExtensionsList,
        onViewSubmissions: handleOpenSubmissions,
      }}
    >
      <AssignmentSubmissionsDialog
        open={submissionsOpen}
        assignment={submissionsAssignment}
        loadSubmissions={loadAssignmentSubmissions}
        loadQuestions={loadAssignmentQuestions}
        // keep the assignment so the title stays put during the close animation
        onClose={() => setSubmissionsOpen(false)}
      />

      {/* Edit due date dialog */}
      <Dialog
        open={dueDateDialogOpen}
        onClose={() => {
          setDueDateDialogOpen(false);
          setDueDateEditAssignment(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Edit due date</DialogTitle>
        <DialogContent>
          {dueDateEditAssignment && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {dueDateEditAssignment.name}
            </Typography>
          )}
          <TextField
            label="Due date"
            type="date"
            value={dueDateForm.dueDate}
            onChange={(e) =>
              setDueDateForm((prev) => ({ ...prev, dueDate: e.target.value }))
            }
            fullWidth
            InputLabelProps={{ shrink: true }}
            sx={{ mb: 2 }}
          />
          <TextField
            label="Due time"
            type="time"
            value={dueDateForm.dueTime}
            error={!hasValidDueDateEdit}
            helperText={!hasValidDueDateEdit ? "Choose an unambiguous New York time" : undefined}
            onChange={(e) =>
              setDueDateForm((prev) => ({ ...prev, dueTime: e.target.value }))
            }
            fullWidth
            InputLabelProps={{ shrink: true }}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setDueDateDialogOpen(false);
              setDueDateEditAssignment(null);
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleEditDueDateSubmit}
            disabled={!dueDateForm.dueDate || !hasValidDueDateEdit}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
      {/* Classwide extension */}
      <ClasswideExtensionDialog
        open={classwideOpen}
        assignment={extensionAssignment}
        form={classwideForm}
        onChange={(patch) => setClasswideForm((prev) => ({ ...prev, ...patch }))}
        onClose={() => {
          if (classwideSaving) return;
          setClasswideOpen(false);
          setClasswideError("");
        }}
        onSubmit={handleClasswideSubmit}
        saving={classwideSaving}
        error={classwideError}
      />

      {/* Extension list */}
      <AssignmentExtensionsDialog
        open={extensionsListOpen}
        assignment={extensionAssignment}
        loadExtensions={loadAssignmentExtensions}
        onClose={() => setExtensionsListOpen(false)}
        onClasswide={() => {
          setExtensionsListOpen(false);
          if (extensionAssignment) handleOpenClasswideExtension(extensionAssignment);
        }}
      />
    </CourseActivityPage>
  );
}
