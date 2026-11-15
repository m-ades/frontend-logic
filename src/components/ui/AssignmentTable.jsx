import { roundNumber, formatNumber } from "../../utils/numberUtils.js";
import {
  Paper,
  Box,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  Stack,
  Button,
  Divider,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Edit as EditIcon, Psychology as PracticeIcon } from "@mui/icons-material";
import {
  Lock,
  Unlock,
  MoreVertical,
  FileEdit,
  CheckCircle,
  Plus,
} from "lucide-react";
import { formatEasternDateTime } from "../../utils/easternTime.js";
import { Link as RouterLink } from "react-router-dom";

export default function AssignmentTable({
  items,
  type = "assignment",
  getItemPath,
  navigationState,
  onToggleLock,
  onTogglePublish,
  onMenuOpen,
  onEditDueDate,
  onCreate,
  emptyMessage,
  getStatusColor,
  getStatusText,
}) {
  const isPractice = type === "practice";
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const dueDateLabel = (item) => (
    formatEasternDateTime(item.dueDate, item.dueTime) ?? "—"
  );
  // the pencil only shows while the due date is hovered
  const dueDateHoverSx = {
    "& .due-date-pencil": {
      opacity: 0,
      transition: "opacity 0.15s ease",
    },
    "&:hover .due-date-pencil": { opacity: 1 },
  };
  const dueDate = (item) => (
    <Stack direction="row" alignItems="center" spacing={0.5}>
      <Typography variant="body2" color="text.secondary">
        {dueDateLabel(item)}
      </Typography>
      {onEditDueDate && (
        <Tooltip title="Edit due date">
          <IconButton
            className="due-date-pencil"
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onEditDueDate(item);
            }}
            sx={{ p: 0.25 }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
  const completion = (item, centered) => {
    const totalStudents = item.totalStudents ?? 0;
    const numerator = item.submissions ?? item.completions ?? 0;
    const completionRate = totalStudents > 0 ? roundNumber((numerator / totalStudents) * 100) : 0;
    return (
      <Stack direction="row" spacing={centered ? 1 : 0.5} alignItems="center" justifyContent={centered ? "center" : undefined}>
        <Typography variant="body2">
          {numerator}/{totalStudents}
        </Typography>
        {completionRate === 100 && (
          <CheckCircle size={16} color="#4caf50" />
        )}
      </Stack>
    );
  };
  const average = (item) => (
    <Typography variant="body2" fontWeight={600}>
      {item.averageGrade == null ? "—" : `${formatNumber(item.averageGrade)}%`}
    </Typography>
  );
  const statusChip = (item) => (
    <Chip
      label={getStatusText(item)}
      color={getStatusColor(item)}
      size="small"
      sx={{ fontWeight: 600 }}
    />
  );
  const nameLink = (item, sx, noWrap = false) => (
    <>
      {isPractice && <PracticeIcon sx={{ fontSize: 16, color: "text.secondary" }} />}
      <Typography
        component={RouterLink}
        to={getItemPath(item)}
        state={navigationState}
        variant="body2"
        fontWeight={500}
        noWrap={noWrap}
        sx={{
          color: "inherit",
          textDecoration: "none",
          cursor: "pointer",
          ...sx,
          "&:hover": {
            color: "primary.main",
            textDecoration: "underline",
          },
        }}
      >
        {item.name}
      </Typography>
      {item.isLocked && <Lock size={14} color="#666" />}
    </>
  );
  const actions = (item, justifyContent) => (
    <Stack direction="row" spacing={0.5} justifyContent={justifyContent}>
      <Tooltip title="Open Assignment">
        <IconButton
          size="small"
          component={RouterLink}
          to={getItemPath(item)}
          state={navigationState}
          aria-label={`Open ${item.name}`}
        >
          <FileEdit size={18} />
        </IconButton>
      </Tooltip>
      <Tooltip title={item.isLocked ? "Unlock" : "Lock"}>
        <IconButton
          size="small"
          onClick={() => onToggleLock(item.id)}
          color={item.isLocked ? "default" : "warning"}
        >
          {item.isLocked ? (
            <Lock size={18} />
          ) : (
            <Unlock size={18} />
          )}
        </IconButton>
      </Tooltip>
      <Tooltip title="More Actions">
        <IconButton
          size="small"
          onClick={(e) => onMenuOpen(e, item)}
        >
          <MoreVertical size={18} />
        </IconButton>
      </Tooltip>
    </Stack>
  );

  if (items.length === 0) {
    return (
      <Paper elevation={2} sx={{ width: "100%", overflow: "hidden" }}>
        <Box sx={{ textAlign: "center", py: 8 }}>
          {isPractice && (
            <PracticeIcon sx={{ fontSize: 48, color: "text.disabled", mb: 2 }} />
          )}
          <Typography variant="h6" component="h2" color="text.secondary" gutterBottom>
            {emptyMessage.title}
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            {emptyMessage.description}
          </Typography>
          <Button
            variant="contained"
            startIcon={<Plus size={20} />}
            onClick={onCreate}
          >
            {emptyMessage.buttonText}
          </Button>
        </Box>
      </Paper>
    );
  }

  if (isMobile) {
    return (
      <Paper elevation={2} sx={{ width: "100%", overflow: "hidden" }}>
        <Stack divider={<Divider flexItem />} sx={{ width: "100%" }}>
          {items.map((item) => (
            <Box key={item.id} sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  flexWrap="wrap"
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{ minWidth: 0 }}
                  >
                    {nameLink(item, { wordBreak: "break-word" })}
                  </Stack>
                  {statusChip(item)}
                </Stack>

                {!isPractice && (
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={dueDateHoverSx}
                  >
                    <Typography variant="caption" color="text.secondary">
                      Due date
                    </Typography>
                    {dueDate(item)}
                  </Stack>
                )}

                {isPractice ? (
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="caption" color="text.secondary">
                      Completions
                    </Typography>
                    {completion(item, false)}
                  </Stack>
                ) : (
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" color="text.secondary">
                        Submissions
                      </Typography>
                      {completion(item, false)}
                    </Stack>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" color="text.secondary">
                        Average
                      </Typography>
                      {average(item)}
                    </Stack>
                  </Stack>
                )}

                {actions(item, "flex-end")}
              </Stack>
            </Box>
          ))}
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper elevation={2} sx={{ width: "100%", overflow: "hidden" }}>
      <Box sx={{ width: "100%", overflowX: "auto" }}>
        <Table sx={{ tableLayout: "fixed" }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600, width: "25%" }}>
                Name
              </TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              {!isPractice && (
                <TableCell sx={{ fontWeight: 600, minWidth: 180 }}>
                  Due Date & Time
                </TableCell>
              )}
              {isPractice ? (
                <TableCell align="center" sx={{ fontWeight: 600 }}>
                  Completions
                </TableCell>
              ) : (
                <>
                  <TableCell align="center" sx={{ fontWeight: 600 }}>
                    Submissions
                  </TableCell>
                  <TableCell align="center" sx={{ fontWeight: 600 }}>
                    Average
                  </TableCell>
                </>
              )}
              <TableCell align="center" sx={{ fontWeight: 600 }}>
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id} hover>
                <TableCell sx={{ width: "25%", overflow: "hidden" }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, overflow: "hidden" }}>
                    {nameLink(item, { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }, true)}
                  </Box>
                </TableCell>
                <TableCell>
                  {statusChip(item)}
                </TableCell>
                {!isPractice && (
                  <TableCell>
                    <Box sx={dueDateHoverSx}>
                      {dueDate(item)}
                    </Box>
                  </TableCell>
                )}
                <TableCell align="center">
                  {completion(item, true)}
                </TableCell>
                {!isPractice && (
                  <TableCell align="center">
                    {average(item)}
                  </TableCell>
                )}
                <TableCell align="center">
                  {actions(item, "center")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Paper>
  );
}
