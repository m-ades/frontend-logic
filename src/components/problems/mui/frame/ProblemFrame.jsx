import { useRef } from 'react'
import { Box, Card, Stack } from '@mui/material'
import StatusBanner, { isTerminalStatus } from '../../../ui/StatusBanner.jsx'
import PromptText from '../../../ui/PromptText.jsx'
import EditQuestionButton from './EditQuestionButton.jsx'
import ProblemSetButtons from './ProblemSetButtons.jsx'
import InstructorQuestionEditor from '../../InstructorQuestionEditor.jsx'
import SolutionReveal from '../../SolutionReveal.jsx'
import { useProblem } from '../../ProblemContext.jsx'

const QUESTION_CARD_WIDTH = '57.5rem'
export const choiceLabelSx = {
  '& .MuiFormControlLabel-label': { fontSize: '1rem' },
}
export const choiceLabelWithGapSx = {
  ...choiceLabelSx,
  mb: 1,
}
export const sectionLabelSx = {
  mb: 1,
  color: 'text.secondary',
  fontSize: '0.875rem',
  lineHeight: 1.2,
}

/*
the card every problem renders in with its label, prompt, verdict, buttons, editor and revealed answer
callers pass their checker and own only the question specific content
expanding frames start at the reading width and grow for wide tables
*/
export default function ProblemFrame({
  checker,
  solution = null,
  actionNode,
  prompt = '',
  promptSx,
  expandForContent = false,
  children,
}) {
  const { problem, label, isInstructorView, onQuestionSaved } = useProblem()
  const editorRef = useRef(null)
  const canEdit = isInstructorView && Boolean(problem)
  const frameSx = {
    width: expandForContent ? 'fit-content' : `min(100%, ${QUESTION_CARD_WIDTH})`,
    minWidth: expandForContent ? `min(100%, ${QUESTION_CARD_WIDTH})` : 0,
    maxWidth: '100%',
    alignSelf: 'flex-start',
  }

  return (
    <Stack spacing={3} sx={{ ...frameSx, px: 0, alignItems: 'stretch' }}>
      <Box sx={{ width: '100%', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Card
          elevation={0}
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            boxShadow: (theme) => theme.customShadows?.widget || theme.shadows[2],
            backgroundColor: 'background.paper',
            minWidth: 0,
            overflow: 'visible',
            minHeight: '15rem',
            flexGrow: 1,
            alignSelf: 'stretch',
            width: '100%',
            maxWidth: '100%',
            ...(expandForContent && { width: 'fit-content', minWidth: '100%', alignSelf: 'flex-start' }),
          }}
        >
          <Stack spacing={1.5} sx={{ px: 2, pb: 2, pt: { xs: 1.125, md: 1.375 }, position: 'relative' }}>
            {label && (
              <Box sx={{ color: 'text.secondary', fontSize: '0.875rem', lineHeight: 1.2, pr: 4 }}>
                {label}
              </Box>
            )}
            {canEdit && <EditQuestionButton onClick={() => editorRef.current?.open?.()} />}
            {prompt && (
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
                <PromptText content={prompt} sx={{ flex: 1, ...promptSx }} />
              </Box>
            )}
            {children}
            {solution && <SolutionReveal show={checker?.showSolution}>{solution}</SolutionReveal>}
          </Stack>
        </Card>
      </Box>
      {checker && isTerminalStatus(checker.status) && (
        <StatusBanner status={checker.status} message={checker.message} onClose={checker.dismiss} />
      )}
      {actionNode !== undefined ? actionNode : checker && <ProblemSetButtons checker={checker} />}
      {canEdit && (
        <InstructorQuestionEditor ref={editorRef} proof={problem} isInstructorView onSaved={onQuestionSaved} trigger="none" logicSystem={problem.logicSystem} />
      )}
    </Stack>
  )
}
