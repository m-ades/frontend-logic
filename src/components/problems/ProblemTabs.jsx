import { formatNumber } from "../../utils/numberUtils.js";
import * as React from 'react'
import { Box, Stack, Tabs, Tab, useTheme, useMediaQuery, Button, Menu, MenuItem } from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CancelIcon from '@mui/icons-material/Cancel'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import AddIcon from '@mui/icons-material/Add'
import ProofEditor from './ProofEditor.jsx'
import ErrorBoundary from '../ui/ErrorBoundary.jsx'
import LogicProblem from './LogicProblem.jsx'
import TruthTableEditor from './truth-table/TruthTableEditor.jsx'
import { ProblemNavigationContext } from './ProblemNavigationContext.jsx'
import { allowPartialForProof, displayScoreForProof } from '../../utils/problemHelpers.js'
import InstructorQuestionEditor from './InstructorQuestionEditor.jsx'
import { isDerivationProblemType } from '../../lib/logicSystems.js'
import { PROBLEM_TYPES, blankProblem, problemSectionLabel } from '../../lib/problemTypes.js'
import { updateRulebookForProblem, useLayoutDispatch } from '../../context/LayoutContext.jsx'
import QuestionAttemptOverrideDialog from '../ui/assignments/QuestionAttemptOverrideDialog.jsx'
import useIsPhone from '../../hooks/useIsPhone.js'

function TabPanel(props) {
  const { children, value, index, ...other } = props;
  const isActive = value === index;

  return (
    <div
      role="tabpanel"
      hidden={!isActive}
      id={`vertical-tabpanel-${index}`}
      aria-labelledby={`vertical-tab-${index}`}
      style={{ 
        flexGrow: 1, 
        width: '100%', 
        minWidth: 0,
        position: 'relative',
        overflowX: 'hidden',
        overflowY: 'visible',
      }}
      {...other}
    >
      {isActive && (
        <Box 
          sx={{ 
            // let page scroll
            pl: { xs: 0, md: 3 }, 
            pr: { xs: 0, md: 3 }, 
            pt: { xs: 2, md: 0 }, 
            pb: 0, 
            overflowX: 'auto',
            overflowY: 'visible',
            minWidth: 0, 
            width: '100%',
            maxWidth: '100%',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {children}
        </Box>
      )}
    </div>
  );
}

function a11yProps(index) {
  return {
    id: `vertical-tab-${index}`,
    'aria-controls': `vertical-tabpanel-${index}`,
  };
}

export default function ProblemTabs({
  worksheet,
  currentProofIndex,
  onProofIndexChange,
  completedProofs,
  questionScores = {},
  onProofComplete,
  getSavedProofState,
  handleProofStateChange,
  total,
  completionPercent,
  gradeLabel,
  policySummary = [],
  isOverdue,
  isInstructorView = false,
  canGrantAttempts = isInstructorView,
  canSubmitWhileLocked = false,
  onQuestionSaved,
  onQuestionCreated,
  logicSystem,
}) {
  const proofs = worksheet.proofs
  const assignmentId = worksheet.id
  const isAssignmentLocked = !canSubmitWhileLocked && (worksheet.isLocked ?? false)
  const groupQuestionsByType = worksheet.groupQuestionsByType ?? false
  const layoutDispatch = useLayoutDispatch()
  const activeProblemType = proofs[currentProofIndex]?.type ?? null

  React.useEffect(() => {
    updateRulebookForProblem(layoutDispatch, activeProblemType)
  }, [activeProblemType, layoutDispatch])

  React.useEffect(() => () => {
    updateRulebookForProblem(layoutDispatch, null)
  }, [layoutDispatch])

  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const isPhone = useIsPhone() // fullscreen layout only on phones
  const desktopStickyTop = 0
  const desktopSidebarMaxHeight = `min(calc(100dvh - ${theme.spacing(8)}), 650px)`
  // lift fullscreen so Next keeps fullscreen and shows next question in fullscreen
  const [fullScreenOpen, setFullScreenOpen] = React.useState(false)
  const [fullScreenFocusTarget, setFullScreenFocusTarget] = React.useState(null)

  const [createAnchorEl, setCreateAnchorEl] = React.useState(null)
  const [createProof, setCreateProof] = React.useState(null)
  const createEditorRef = React.useRef(null)
  const pendingCreateOpenRef = React.useRef(false)
  const [attemptOverrideOpen, setAttemptOverrideOpen] = React.useState(false)

  const currentProof = proofs?.[currentProofIndex] ?? null

  const nextOrderIndex = React.useMemo(() => {
    if (!proofs?.length) return 0
    const maxIndex = proofs.reduce((max, proof) => {
      const v = Number(proof.orderIndex)
      return Number.isFinite(v) ? Math.max(max, v) : max
    }, -1)
    return maxIndex >= 0 ? maxIndex + 1 : proofs.length
  }, [proofs])

  const handleCreateMenuOpen = (event) => {
    setCreateAnchorEl(event.currentTarget)
  }

  const handleCreateMenuClose = () => {
    setCreateAnchorEl(null)
  }

  const handleCreateStart = (type) => {
    setCreateProof(blankProblem(type))
    pendingCreateOpenRef.current = true
    setCreateAnchorEl(null)
  }

  React.useEffect(() => {
    if (!pendingCreateOpenRef.current || !createProof) return
    pendingCreateOpenRef.current = false
    createEditorRef.current?.open?.()
  }, [createProof])
  
  const handleTabChange = (e, newValue) => onProofIndexChange(newValue)

  return (
    <Box sx={{ width: '100%', mt: 0 }}>
    <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: { xs: 'column', md: 'row' }, mt: 0, minWidth: 0, maxWidth: '100%' }}>
      <Box sx={{ 
        display: 'flex', 
        flexDirection: 'column',
        minWidth: { xs: 'auto', md: 200 },
        maxWidth: { xs: '100%', md: 200 },
        position: { xs: 'static', md: 'sticky' },
        top: { xs: 'auto', md: desktopStickyTop },
        alignSelf: { xs: 'stretch', md: 'flex-start' },
        maxHeight: { xs: 'none', md: desktopSidebarMaxHeight },
        overflow: { xs: 'visible', md: 'hidden' },
      }}>
        <Tabs
          orientation={isMobile ? 'horizontal' : 'vertical'}
          variant="scrollable"
          scrollButtons={isMobile ? 'auto' : false}
          allowScrollButtonsMobile
          value={currentProofIndex}
          onChange={handleTabChange}
          aria-label="Problem tabs"
          textColor="primary"
          indicatorColor="primary"
          sx={{ 
            borderRight: { xs: 0, md: 0 },
            borderBottom: { xs: 0, md: 0 },
            minWidth: { xs: 'auto', md: 200 },
            maxWidth: { xs: '100%', md: 200 },
            flex: { xs: '0 0 auto', md: '1 1 auto' },
            minHeight: 0,
            overflow: 'hidden',
            '& .MuiTabs-scroller': {
              overflowY: { xs: 'visible', md: 'auto !important' },
              overflowX: { xs: 'auto !important', md: 'hidden !important' },
            },
            '& .MuiTab-root': {
              color: 'primary.main',
              transition: 'all 0.2s ease',
              minWidth: { xs: 'auto', md: 200 },
              fontSize: { xs: '0.875rem', md: '1rem' },
              textTransform: 'none',
              '&:hover': {
                color: 'primary.main',
                backgroundColor: 'rgba(47, 107, 255, 0.08)',
              },
            },
            '& .MuiTab-root.Mui-selected': {
              color: 'primary.main',
              fontWeight: 600,
            },
            '& .MuiTabs-indicator': {
              backgroundColor: 'primary.main',
            },
          }}
        >
          {proofs.map((proof, idx) => {
            const pointsPerQuestion = proofs.length > 0 ? 100 / proofs.length : 0
            const maxLabel = formatNumber(pointsPerQuestion)
            const sectionLabel = problemSectionLabel(proof.type)
            const startsSection = groupQuestionsByType
              && (idx === 0 || problemSectionLabel(proofs[idx - 1]?.type) !== sectionLabel)
            const isCorrect = completedProofs.has(proof.id)
            const isLockedOut = !isCorrect
              && Number.isFinite(proof.attemptLimit)
              && Number.isFinite(proof.attemptCount)
              && proof.attemptCount >= proof.attemptLimit
            const rawScore = questionScores[proof.questionId]
            const hasScore = rawScore != null && Number.isFinite(Number(rawScore))
            const score = displayScoreForProof(proof, rawScore)
            const scoreLabel = hasScore
              ? { text: `${formatNumber((Number(score) / 100) * pointsPerQuestion)}/${maxLabel}`, color: score >= 100 ? theme.palette.success.main : score > 0 ? theme.palette.text.secondary : theme.palette.error.main }
              : isCorrect
                ? { text: `${maxLabel}/${maxLabel}`, color: theme.palette.success.main }
                : isLockedOut
                  ? { text: `0/${maxLabel}`, color: theme.palette.error.main }
                  : null
            const statusIcon = isCorrect || (hasScore && score >= 100)
              ? <CheckCircleIcon sx={{ fontSize: 18, color: 'success.main' }} aria-label="Correct" />
              : (hasScore && score === 0) || (isLockedOut && !hasScore)
                ? <CancelIcon sx={{ fontSize: 18, color: 'error.main' }} aria-label="Incorrect" />
                : allowPartialForProof(proof, rawScore) && hasScore && score > 0 && score < 100
                  ? <WarningAmberIcon sx={{ fontSize: 18, color: 'warning.main' }} aria-label="Partial credit" />
                  : null
            return (
            <Tab
              key={proof.id}
              label={
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: isPhone && fullScreenOpen ? 'row' : 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isPhone && fullScreenOpen ? 1 : 0.25,
                    width: '100%',
                  }}
                >
                  {startsSection && (
                    <Box
                      component="span"
                      sx={{
                        alignSelf: 'stretch',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                        color: 'text.secondary',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        lineHeight: 1.4,
                        mb: 0.5,
                        pb: 0.5,
                        textAlign: 'left',
                        textTransform: 'uppercase',
                      }}
                    >
                      {sectionLabel}
                    </Box>
                  )}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <span>Problem {idx + 1}</span>
                    {statusIcon}
                  </Box>
                  {scoreLabel && (
                    <span style={{ fontSize: '0.875rem', fontWeight: 500, color: scoreLabel.color }}>
                      {scoreLabel.text}
                    </span>
                  )}
                </Box>
              }
              {...a11yProps(idx)}
              sx={{ 
                textAlign: 'center',
                color: 'text.primary',
                '&:hover': {
                  color: 'primary.main',
                  '& span': {
                    color: 'primary.main',
                  },
                },
                '&.Mui-selected': {
                  color: 'primary.main',
                  '& span': {
                    color: 'primary.main',
                  },
                },
              }}
            />
            )
          })}
        </Tabs>
        {!isMobile && (
          <Box sx={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: 0
          }}>
            {(isInstructorView || canGrantAttempts) && (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5, pb: 1, px: 1 }}>
                {isInstructorView && (
                  <Button
                    size="small"
                    startIcon={<AddIcon />}
                    variant="text"
                    onClick={handleCreateMenuOpen}
                    disabled={!assignmentId}
                    sx={{
                      width: 160,
                      justifyContent: 'flex-start',
                      textTransform: 'none',
                      fontSize: { xs: '0.875rem', md: '1rem' },
                      fontWeight: 400,
                      color: 'primary.main',
                      '&:hover': { backgroundColor: 'rgba(47, 107, 255, 0.08)' },
                    }}
                  >
                    Add question
                  </Button>
                )}
                {canGrantAttempts && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => setAttemptOverrideOpen(true)}
                    disabled={!currentProof?.questionId}
                    sx={{
                      width: 160,
                      justifyContent: 'flex-start',
                      textTransform: 'none',
                      fontSize: { xs: '0.875rem', md: '1rem' },
                      fontWeight: 400,
                      color: 'primary.main',
                      '&:hover': { backgroundColor: 'rgba(47, 107, 255, 0.08)' },
                    }}
                  >
                    Extra attempts
                  </Button>
                )}
                {isInstructorView && (
                  <>
                    <Menu
                      anchorEl={createAnchorEl}
                      open={Boolean(createAnchorEl)}
                      onClose={handleCreateMenuClose}
                      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                    >
                      {PROBLEM_TYPES.map(({ type, label }) => (
                        <MenuItem key={type} onClick={() => handleCreateStart(type)}>{label}</MenuItem>
                      ))}
                    </Menu>
                    {createProof && (
                      <InstructorQuestionEditor
                        ref={createEditorRef}
                        proof={createProof}
                        isInstructorView
                        trigger="none"
                        mode="create"
                        assignmentId={assignmentId}
                        orderIndex={nextOrderIndex}
                        logicSystem={logicSystem}
                        onCreated={(created) => {
                          onQuestionCreated?.(assignmentId, created)
                          setCreateProof(null)
                        }}
                      />
                    )}
                  </>
                )}
              </Box>
            )}
            <Box sx={{
              fontSize: { xs: '0.875rem', md: '1rem' },
              color: 'text.primary',
              py: 1.5,
              px: 3,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.5,
              textAlign: 'center',
              minWidth: { xs: 'auto', md: 200 },
              width: '100%'
            }}>
              <span>Total score: {gradeLabel}</span>
              {completionPercent === 100 && total > 0 && (
                <CheckCircleIcon sx={{ color: 'primary.main', fontSize: 16 }} />
              )}
            </Box>
            {!isInstructorView && policySummary.length > 0 && (
              <Box sx={{
                px: 3,
                pb: 1.5,
                color: 'text.secondary',
                fontSize: '0.8rem',
                textAlign: 'right',
                minWidth: { xs: 'auto', md: 200 },
                width: '100%',
              }}>
                {policySummary.map((line) => (
                  <div key={line.label}>
                    {line.value ? (
                      <>
                        <div>{line.label}:</div>
                        <div>{line.value}</div>
                      </>
                    ) : (
                      <div>{line.label}</div>
                    )}
                  </div>
                ))}
              </Box>
            )}
            {isOverdue && (
              <Box sx={{
                fontSize: { xs: '0.875rem', md: '1rem' },
                color: 'error.main',
                py: 1.5,
                px: 3,
                textAlign: 'center',
                minWidth: { xs: 'auto', md: 200 },
                width: '100%'
              }}>
                Past due
              </Box>
            )}
          </Box>
        )}
      </Box>
        {proofs.map((proof, idx) => {
          const isFirst = idx === 0
          const isLast = idx >= proofs.length - 1
          const handlePrev = isFirst ? null : () => handleTabChange(null, idx - 1)
          const handleNext = isLast ? null : () => handleTabChange(null, idx + 1)
          const problemLabel = `Problem ${idx + 1}`
          return (
            <ProblemNavigationContext.Provider
              key={proof.id}
              value={{
                onPrev: handlePrev,
                onNext: handleNext,
              }}
            >
              <TabPanel value={currentProofIndex} index={idx}>
                <Stack spacing={3} sx={{ minWidth: 0 }}>
                  {canGrantAttempts && isMobile && (
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setAttemptOverrideOpen(true)}
                        disabled={!proof?.questionId}
                      >
                        Extra attempts
                      </Button>
                    </Box>
                  )}
                  <Box sx={{ minWidth: 0 }}>
                      <ErrorBoundary scoped message="This problem failed to load. Other problems still work.">
                      {(() => {
                        const savedState = getSavedProofState(proof.id)
                        // the proof carries the course system
                        const logicSystem = proof.logicSystem
                        const isDerivation = !proof.type || isDerivationProblemType(proof.type)
                        const shouldAttachAttempts = !isDerivation && proof.type
                        const savedStateWithAttempts = shouldAttachAttempts
                          ? { ...(savedState || {}), attemptCount: proof.attemptCount ?? 0, solved: completedProofs.has(proof.id) }
                          : savedState

                        if (proof.type === 'truth-table') {
                          return (
                            <TruthTableEditor
                              proof={proof}
                              problemLabel={problemLabel}
                              savedState={savedStateWithAttempts}
                              onStateChange={(state) => handleProofStateChange(proof.id, state, {
                                assignmentQuestionId: proof.questionId
                              })}
                              onProofComplete={onProofComplete}
                              isAssignmentLocked={isAssignmentLocked}
                              isInstructorView={isInstructorView}
                              onQuestionSaved={onQuestionSaved}
                              logicSystem={logicSystem}
                            />
                          )
                        }

                        if (isDerivation) {
                          // only worksheets 14-16 and practice set (17) use derivation
                          // default to derivation if type is not specified (backwards compatibility)
                          const derivationQuestionKey = JSON.stringify({
                            premises: proof.premises || [],
                            conclusion: proof.conclusion || '',
                          })
                          return (
                            <ProofEditor
                              key={`proof-${proof.id}-${derivationQuestionKey}`}
                              proof={proof}
                              problemLabel={problemLabel}
                              onProofComplete={onProofComplete}
                              savedState={savedStateWithAttempts}
                              onStateChange={(state, options = {}) => handleProofStateChange(proof.id, state, {
                                assignmentQuestionId: proof.questionId,
                                immediate: Boolean(options.immediate),
                              })}
                              isAssignmentLocked={isAssignmentLocked}
                              fullScreenOpen={fullScreenOpen}
                              fullScreenFocusTarget={fullScreenFocusTarget}
                              onOpenFullScreen={(focusTarget) => {
                                setFullScreenFocusTarget(focusTarget ?? null)
                                setFullScreenOpen(true)
                              }}
                              onCloseFullScreen={() => {
                                setFullScreenOpen(false)
                                setFullScreenFocusTarget(null)
                              }}
                              totalQuestions={proofs.length}
                              isCurrentCorrect={completedProofs.has(proof.id)}
                              currentQuestionScore={displayScoreForProof(proof, questionScores[proof.questionId])}
                              isInstructorView={isInstructorView}
                              onQuestionSaved={onQuestionSaved}
                              logicSystem={logicSystem}
                            />
                          )
                        }

                        return (
                          <LogicProblem
                            key={`proof-${proof.id}`}
                            proof={proof}
                            problemLabel={problemLabel}
                            onProofComplete={onProofComplete}
                            savedState={savedStateWithAttempts}
                            onStateChange={(state) => handleProofStateChange(proof.id, state, {
                              assignmentQuestionId: proof.questionId
                            })}
                            isAssignmentLocked={isAssignmentLocked}
                            isInstructorView={isInstructorView}
                            onQuestionSaved={onQuestionSaved}
                            logicSystem={logicSystem}
                          />
                        )
                      })()}
                      </ErrorBoundary>
                  </Box>
                </Stack>
              </TabPanel>
            </ProblemNavigationContext.Provider>
          )
        })}
      {canGrantAttempts && (
        <QuestionAttemptOverrideDialog
          open={attemptOverrideOpen}
          onClose={() => setAttemptOverrideOpen(false)}
          questionId={currentProof?.questionId}
          questionLabel={currentProof ? `Problem ${currentProofIndex + 1}` : ""}
          baseAttemptLimit={currentProof?.attemptLimit ?? 3}
        />
      )}
    </Box>
    </Box>
  )
}
