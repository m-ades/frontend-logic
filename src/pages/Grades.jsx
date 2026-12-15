import { formatNumber } from "../utils/numberUtils.js";
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Box, Typography, CardContent, Stack, useMediaQuery } from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'
import ThemedCard from '../components/ui/ThemedCard.jsx'
import LoadingSpinner from '../components/ui/LoadingSpinner.jsx'
import { formatDateTime } from '../utils/formatting.js'
import { fetchJson, getActiveUserId } from '../utils/api.js'
import { sortAssignmentsBySubchapter } from '../utils/assignmentSort.js'
import { courseAssignmentsQuery } from '../context/CoursesContext.jsx'
import { useAppRuntime } from '../hooks/useAppRuntime.js'
import { summarizeStudentGrades } from '../utils/gradingUtils.js'

function NoRowsOverlay() {
  return (
    <Box sx={{ p: 2, textAlign: 'center', width: '100%' }}>
      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '1rem' }}>
        No unlocked assignments yet.
      </Typography>
    </Box>
  )
}

export default function Grades() {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('sm'))
  const { isSandbox, sandbox: sandboxData, user, courses, activeCourseId } = useAppRuntime()
  const dropLowestN = courses.find((course) => course.id === activeCourseId)?.dropLowestN ?? 0
  const courseIdForApi = isSandbox ? null : (activeCourseId ?? null)
  const userId = isSandbox ? user.id : getActiveUserId()

  const assignmentsQuery = useQuery({
    ...courseAssignmentsQuery(courseIdForApi),
    enabled: !isSandbox && !!courseIdForApi,
  })

  const gradesQuery = useQuery({
    queryKey: ['user-grades', userId],
    queryFn: () => fetchJson(`/api/users/${userId}/grades`),
    enabled: !isSandbox && !!userId,
  })

  const assignments = isSandbox ? sandboxData.assignments : (assignmentsQuery.data ?? [])
  const grades = isSandbox ? sandboxData.grades : (gradesQuery.data ?? [])
  const isLoadingGrades = isSandbox ? false : (assignmentsQuery.isPending || gradesQuery.isPending)
  const loadFailed = !isSandbox && (assignmentsQuery.isError || gradesQuery.isError)

  const gradeEntries = useMemo(() => {
    if (!isSandbox && !courseIdForApi) return []
    const gradedAssignments = sortAssignmentsBySubchapter(
      (assignments || []).filter(
        (a) => a.kind !== 'practice' && a.is_locked === false
      )
    )
    const gradeMap = new Map((grades || []).map((g) => [g.assignment_id, g]))
    return gradedAssignments.map((assignment) => ({
      ...gradeMap.get(assignment.id),
      Assignment: assignment,
    }))
  }, [isSandbox, courseIdForApi, assignments, grades])

  const { average } = useMemo(
    () => summarizeStudentGrades(gradeEntries, dropLowestN),
    [gradeEntries, dropLowestN]
  )

  const rows = useMemo(
    () =>
      gradeEntries.map((grade) => {
        const assignment = grade.Assignment
        const due = assignment.policy?.due_at ?? assignment.due_at ?? assignment.due_date
        const total = grade.max_score ?? assignment.total_points
        const score = grade.final_score ?? grade.raw_score ?? 0
        const percentage = total > 0 ? (score / total) * 100 : 0

        const noSubmission =
          (grade.final_score ?? 0) === 0 &&
          (grade.raw_score ?? 0) === 0 &&
          grade.graded_by == null
        const submittedLabel = noSubmission
          ? 'No submission'
          : grade.graded_at
            ? formatDateTime(grade.graded_at)
            : '—'

        return {
          id: assignment.id,
          assignment: assignment.title || 'Assignment',
          due: due ? formatDateTime(due) : '—',
          submitted: submittedLabel,
          percent: `${formatNumber(percentage)}%`
        }
      }),
    [gradeEntries]
  )

  const columns = useMemo(
    () => {
      const assignment = { field: 'assignment', headerName: 'Assignment', flex: 1, minWidth: isMobile ? 150 : 200 }
      const percent = { field: 'percent', headerName: 'Percent', width: isMobile ? 90 : 110, align: 'right', headerAlign: 'right' }
      const dates = [
        { field: 'due', headerName: 'Due', minWidth: 140 },
        { field: 'submitted', headerName: 'Submitted', minWidth: 140 },
      ]
      return isMobile ? [assignment, percent, ...dates] : [assignment, ...dates, percent]
    },
    [isMobile]
  )

  return (
    <Box sx={{ minWidth: 0, maxWidth: '100%' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 3, fontWeight: 600 }}>
        Grades
      </Typography>

      <ThemedCard>
        <CardContent sx={{ px: { xs: 1.5, sm: 2 }, '& .MuiDataGrid-root': { fontSize: '1rem' } }}>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 2 }}>
            <Typography variant="h6" component="h2" sx={{ fontSize: '1rem' }}>Overall</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '1rem' }}>
              {isLoadingGrades || loadFailed || average == null ? '—' : `${formatNumber(average)}%`}
            </Typography>
          </Stack>
          {loadFailed ? (
            <Typography role="alert" color="error">Could not load grades.</Typography>
          ) : isLoadingGrades ? (
            <Box sx={{ minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <LoadingSpinner label="Loading grades..." />
            </Box>
          ) : (
            <DataGrid
              rows={rows}
              columns={columns}
              autoHeight
              disableColumnMenu
              disableRowSelectionOnClick
              hideFooter
              slots={{ noRowsOverlay: NoRowsOverlay }}
              sx={{ border: 0 }}
            />
          )}
        </CardContent>
      </ThemedCard>
    </Box>
  )
}
