import { Button, IconButton, Stack, Typography } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import { useProblem } from '../../ProblemContext.jsx'

const actionButtonSx = {
  minWidth: { xs: 0, sm: 120 },
  minHeight: { xs: 28, sm: 32 },
  px: { xs: 0.25, sm: 0.75 },
  py: { xs: 0.125, sm: 0.375 },
  borderRadius: 1,
  fontSize: '0.875rem',
  lineHeight: 1.25,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  flex: { xs: '1 1 0', sm: '0 0 auto' },
}
const navButtonSx = { color: 'primary.main', flex: '0 0 auto', p: { xs: 0.5, sm: 1 } }

// submit and clear sit in one row between the previous and next arrows
export default function ProblemSetButtons({
  checker,
  isIncomplete = checker.isIncomplete,
  onCheck = () => checker.check(),
  onStartOver = checker.startOver,
  sx = {},
  scoreLabel,
}) {
  const { onPrev, onNext, readOnly, isAssignmentLocked = false } = useProblem()
  const { isChecking, attemptCount, attemptLimit } = checker
  const attemptsLeft = Math.max(0, attemptLimit - attemptCount)
  return (
    <Stack spacing={0.75} sx={{ mt: 3, ...sx }}>
      <Stack
        direction="row"
        spacing={{ xs: 1.25, sm: 2 }}
        justifyContent="flex-start"
        alignItems="center"
        sx={{ width: '100%', flexWrap: 'nowrap', minWidth: 0 }}
      >
        {onPrev && (
          <IconButton onClick={onPrev} disabled={isChecking} size="small" sx={navButtonSx} aria-label="Previous problem">
            <ArrowBackIcon />
          </IconButton>
        )}
        <Button
          variant="contained"
          onClick={() => onCheck()}
          disabled={isChecking || isIncomplete || checker.isLocked || isAssignmentLocked}
          sx={{ ...actionButtonSx, boxShadow: 2 }}
        >
          {isChecking ? 'Submitting...' : 'Submit Answer'}
        </Button>
        <Button
          variant="outlined"
          onClick={onStartOver}
          disabled={readOnly || isChecking || attemptsLeft === 0}
          sx={actionButtonSx}
        >
          Clear Answer
        </Button>
        {scoreLabel?.text != null && (
          <Typography component="span" sx={{ fontSize: '0.875rem', fontWeight: 600, color: scoreLabel.color ?? 'success.main' }}>
            {scoreLabel.text}
          </Typography>
        )}
        {onNext && (
          <IconButton onClick={onNext} disabled={isChecking} size="small" sx={navButtonSx} aria-label="Next problem">
            <ArrowForwardIcon />
          </IconButton>
        )}
      </Stack>
      <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.primary', textAlign: 'left' }}>
        {readOnly ? 'Archived course. Changes are not saved.' : (
          <>Attempts left: {attemptsLeft}/{attemptLimit} | Assignment grade updates with each submitted answer.</>
        )}
      </Typography>
    </Stack>
  )
}
