import { useMemo } from 'react'
import {
  Alert,
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from '@mui/material'
import LoadingSpinner from '@/components/ui/LoadingSpinner.jsx'
import ProblemTabs from '@/components/problems/ProblemTabs.jsx'
import { useAssignmentSession } from '@/hooks/useAssignmentSession.js'
import { worksheetProgress } from '@/utils/problemHelpers.js'
import { useAppRuntime } from '@/hooks/useAppRuntime.js'
import { useLiveWorksheet, useSandboxWorksheet } from '@/hooks/useWorksheet.js'
import { getActiveUserId } from '@/utils/api.js'

// a chapter's linked practice sets solved inline beside the textbook
export default function EmbeddedPracticePane({
  links = [],
  activePracticeId = null,
  onPracticeChange,
}) {
  const { isSandbox } = useAppRuntime()
  const practiceOptions = useMemo(
    () =>
      links.map((link) => ({
        id: link.practiceId,
        label: link.practiceTitle || String(link.practiceId),
      })),
    [links],
  )
  const selectedId = activePracticeId ?? practiceOptions[0]?.id ?? null
  const sandboxSheet = useSandboxWorksheet(isSandbox ? selectedId : null)
  const liveSheet = useLiveWorksheet(selectedId, { enabled: !isSandbox && selectedId != null })
  const sheet = isSandbox ? sandboxSheet : liveSheet
  const isLoading = !isSandbox && liveSheet.isLoading
  const loadError = isSandbox ? '' : liveSheet.loadError
  const progress = worksheetProgress(sheet.worksheet, sheet.completedProofs, sheet.questionScores)
  useAssignmentSession(isSandbox || sheet.readOnly ? null : sheet.worksheet?.id, getActiveUserId())

  if (!practiceOptions.length) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="info">No practice linked to this chapter.</Alert>
      </Box>
    )
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          px: 1.5,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.3 }}>
          Practice
        </Typography>
        {practiceOptions.length > 1 ? (
          <FormControl size="small" fullWidth>
            <InputLabel id="embedded-practice-select-label">Problem set</InputLabel>
            <Select
              labelId="embedded-practice-select-label"
              label="Problem set"
              value={selectedId != null ? String(selectedId) : ''}
              onChange={(event) => onPracticeChange?.(event.target.value)}
              aria-label="Select linked practice set"
            >
              {practiceOptions.map((option) => (
                <MenuItem key={option.id} value={String(option.id)}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.875rem' }}>
            {practiceOptions[0]?.label}
          </Typography>
        )}
      </Box>

      <Box sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto', p: 1.5 }}>
        {isLoading && <LoadingSpinner label="Loading practice…" />}
        {loadError && <Alert severity="error">{loadError}</Alert>}
        {!isLoading && !loadError && !sheet.worksheet && (
          <Alert severity="warning">Practice set not found.</Alert>
        )}
        {sheet.worksheet && <ProblemTabs sheet={sheet} progress={progress} />}
      </Box>
    </Box>
  )
}
