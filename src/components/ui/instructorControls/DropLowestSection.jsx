import { useEffect, useState } from "react";
import { Box, Typography, CardContent, Stack, TextField, Button, Divider } from "@mui/material";
import { Save } from "lucide-react";
import ThemedCard from "../../../components/ui/ThemedCard.jsx";

const MAX_DROP_LOWEST_N = 10;

export default function DropLowestSection({ course, onSave }) {
  const [dropLowestN, setDropLowestN] = useState(course?.dropLowestN ?? 0);

  useEffect(() => {
    setDropLowestN(course?.dropLowestN ?? 0);
  }, [course]);

  return (
    <ThemedCard sx={{ mb: 3 }}>
      <CardContent>
        <Stack spacing={3}>
          <Box>
            <Typography variant="h6" component="h2" fontWeight={600} mb={0.5}>
              Dropped Scores
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Each student's lowest assignment scores are left out of their average
            </Typography>
          </Box>

          <Divider />

          <TextField
            label="Lowest Scores Dropped"
            type="number"
            value={dropLowestN}
            onChange={(e) =>
              setDropLowestN(
                Math.max(0, Math.min(MAX_DROP_LOWEST_N, parseInt(e.target.value) || 0))
              )
            }
            inputProps={{ min: 0, max: MAX_DROP_LOWEST_N }}
            helperText="Drops start once a student has 3 graded assignments and at least one score always counts. Changing this updates every current average."
            sx={{ maxWidth: 420 }}
          />
        </Stack>
      </CardContent>

      <Box sx={{ px: 3, pb: 3, display: "flex", justifyContent: "flex-end" }}>
        <Button
          variant="contained"
          startIcon={<Save size={18} />}
          onClick={() => onSave({ dropLowestN })}
          size="small"
          disabled={dropLowestN === course?.dropLowestN}
        >
          Save Dropped Scores
        </Button>
      </Box>
    </ThemedCard>
  );
}
