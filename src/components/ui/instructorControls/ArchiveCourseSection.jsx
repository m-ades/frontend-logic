import { useState } from "react";
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from "@mui/material";

export default function ArchiveCourseSection({ course, onSave }) {
  const [confirming, setConfirming] = useState(false);
  const archived = course.status === "past";

  return (
    <Stack direction="row" alignItems="center" spacing={2}>
      <Chip label={archived ? "Archived" : "Active"} color={archived ? "default" : "success"} size="small" />
      <Button
        variant="outlined"
        color={archived ? "primary" : "warning"}
        onClick={() => archived ? onSave({ status: "current" }) : setConfirming(true)}
      >
        {archived ? "Unarchive course" : "Archive course"}
      </Button>
      <Dialog open={confirming} onClose={() => setConfirming(false)}>
        <DialogTitle>Archive {course.code}?</DialogTitle>
        <DialogContent>
          Enrollment closes. Students can review assignments and grades but cannot save or submit work.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button color="warning" variant="contained" onClick={() => {
            setConfirming(false);
            onSave({ status: "past" });
          }}>
            Archive course
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
