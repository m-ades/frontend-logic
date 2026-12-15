import { useState } from "react";
import { Button, CardContent, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Save } from "lucide-react";
import { describeDropPolicy } from "../../../utils/gradingUtils.js";
import ThemedCard from "../ThemedCard.jsx";

const MAX_DROP_LOWEST_N = 10;

// preview the selected policy and keep the selection if saving fails
export default function DropLowestSection({ course, onSave }) {
  const [dropLowestN, setDropLowestN] = useState(course.dropLowestN);
  const [status, setStatus] = useState("idle");

  const save = async () => {
    setStatus("saving");
    try {
      await onSave(course.id, { dropLowestN });
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  return (
    <ThemedCard sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" component="h2" fontWeight={600}>
          Dropped Scores
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }} aria-live="polite">
          {describeDropPolicy(dropLowestN)}
        </Typography>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={2}>
          <TextField
            select
            label="Lowest scores to drop"
            size="small"
            sx={{ minWidth: 200 }}
            value={dropLowestN}
            disabled={status === "saving"}
            onChange={(event) => {
              setDropLowestN(Number(event.target.value));
              setStatus("idle");
            }}
          >
            {Array.from({ length: MAX_DROP_LOWEST_N + 1 }, (_, count) => (
              <MenuItem key={count} value={count}>{count}</MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            startIcon={<Save size={18} />}
            onClick={save}
            size="small"
            disabled={status === "saving" || dropLowestN === course.dropLowestN}
          >
            {status === "saving" ? "Saving…" : "Save"}
          </Button>
          {status === "saved" && <Typography variant="body2" role="status">Saved</Typography>}
          {status === "error" && (
            <Typography variant="body2" color="error" role="alert">Could not save. Try again.</Typography>
          )}
        </Stack>
      </CardContent>
    </ThemedCard>
  );
}
