import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useParams, useLocation } from 'react-router-dom'
import { Box } from '@mui/material'
import LoadingSpinner from '../components/ui/LoadingSpinner.jsx'
import WorksheetLayout from '../components/layout/WorksheetLayout.jsx'
import ProblemTabs from '../components/problems/ProblemTabs.jsx'
import { formatEasternFromIso } from '../utils/easternTime.js'
import { API_CONFIG, fetchJson, getActiveUserId } from '../utils/api.js'
import { worksheetProgress } from '../utils/problemHelpers.js'
import { useAppRuntime } from '../hooks/useAppRuntime.js'
import { useLiveWorksheet, useSandboxWorksheet } from '../hooks/useWorksheet.js'
import { hasStaffAccess } from '../utils/auth.js'
import WorksheetTextbookSplit from '../components/textbook/WorksheetTextbookSplit.jsx'
import { useAssignmentSession } from '../hooks/useAssignmentSession.js'

function SandboxWorksheetContent() {
  const { assignmentId } = useParams()
  const location = useLocation()
  const { assignmentsPath, isInstructor } = useAppRuntime()
  const sheet = useSandboxWorksheet(assignmentId)
  const progress = worksheetProgress(sheet.worksheet, sheet.completedProofs, sheet.questionScores)
  const currentWorksheet = sheet.worksheet

  if (!currentWorksheet) {
    return <div>Worksheet not found</div>
  }

  return (
    <WorksheetLayout
      subtitle={currentWorksheet.title || currentWorksheet.name || "Assignment"}
      backTo={location?.state?.returnTo || assignmentsPath}
      completedProofs={sheet.completedProofs}
      isOverdue={progress.isOverdue}
      isLocked={currentWorksheet.isLocked ?? currentWorksheet.is_locked ?? false}
      showPolicyInfo
    >
      <ProblemTabs sheet={sheet} progress={progress} isInstructorView={isInstructor} />
    </WorksheetLayout>
  )
}

function clampIndex(index, length) {
  return Math.max(0, Math.min(index, Math.max(0, length - 1)))
}

const QUESTION_SESSION_TRACKING_ENABLED = true
const QUESTION_IDLE_TIMEOUT_MS = 90_000

// the server keeps the clock so send how long ago the session ended, capped at the idle window so sleep isn't counted as work
const questionSessionEndedMsAgo = (lastActivity, staleEnd) => {
  const now = Date.now()
  return now - (staleEnd ?? Math.min(now, (lastActivity ?? now) + QUESTION_IDLE_TIMEOUT_MS))
}

function RealWorksheetContent() {
  const { worksheetId, assignmentId } = useParams()
  const location = useLocation()
  const { assignmentsPath, isInstructor, user } = useAppRuntime()
  // support both /assignment/:id and /worksheet/:id routes
  const id = assignmentId || worksheetId
  const sheet = useLiveWorksheet(id)
  const { worksheet: currentWorksheet, currentProofIndex, setCurrentProofIndex, loadError } = sheet
  const progress = worksheetProgress(currentWorksheet, sheet.completedProofs, sheet.questionScores)
  const restoredQuestionIndexForAssignmentRef = useRef(null)
  const questionSessionId = useRef(null)
  const questionSessionQuestionIdRef = useRef(null)
  const desiredQuestionSessionQuestionIdRef = useRef(null)
  const questionSessionSyncRef = useRef(Promise.resolve())
  const lastActivityRef = useRef(null)
  const staleSessionEndRef = useRef(null)
  const idleTimeoutIdRef = useRef(null)
  const scheduleIdleTimeoutRef = useRef(() => {})
  const activeUserId = sheet.readOnly ? null : getActiveUserId()
  const isMountedRef = useRef(true)
  const currentProof = currentWorksheet?.proofs[currentProofIndex]
  const backTarget = location?.state?.returnTo || assignmentsPath

  const LAST_QUESTION_KEY = 'logic-app:last-question'
  const getLastQuestionIndex = useCallback((assignmentId) => {
    try {
      const raw = localStorage.getItem(LAST_QUESTION_KEY)
      if (!raw) return null
      const map = JSON.parse(raw)
      const n = map?.[String(assignmentId)]
      return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : null
    } catch {
      return null
    }
  }, [])
  const setLastQuestionIndex = useCallback((assignmentId, index) => {
    try {
      const raw = localStorage.getItem(LAST_QUESTION_KEY) || '{}'
      const map = JSON.parse(raw)
      map[String(assignmentId)] = index
      localStorage.setItem(LAST_QUESTION_KEY, JSON.stringify(map))
    } catch {
      // ignore
    }
  }, [])

  useAssignmentSession(currentWorksheet?.id, activeUserId)

  useEffect(() => () => {
    isMountedRef.current = false
  }, [])

  useEffect(() => {
    // the saved index is restored once per assignment after it loads
    restoredQuestionIndexForAssignmentRef.current = null
  }, [id])

  useEffect(() => {
    // when worksheet has loaded, restore last-question index from localStorage
    const assignmentId = currentWorksheet?.id
    const proofCount = currentWorksheet?.proofs?.length
    if (assignmentId == null || !Number.isFinite(proofCount) || proofCount === 0) return
    if (Number(restoredQuestionIndexForAssignmentRef.current) === Number(assignmentId)) return
    restoredQuestionIndexForAssignmentRef.current = assignmentId
    const saved = getLastQuestionIndex(assignmentId)
    if (saved != null) {
      const clamped = clampIndex(saved, proofCount)
      setCurrentProofIndex(clamped)
    }
  }, [currentWorksheet?.id, currentWorksheet?.proofs?.length, getLastQuestionIndex])

  useEffect(() => {
    // persist current question index so we can land on it next time
    const assignmentId = currentWorksheet?.id
    if (assignmentId == null || !Number.isFinite(currentProofIndex)) return
    setLastQuestionIndex(assignmentId, currentProofIndex)
  }, [currentWorksheet?.id, currentProofIndex, setLastQuestionIndex])

  const syncQuestionSession = useCallback(() => {
    if (!QUESTION_SESSION_TRACKING_ENABLED) {
      questionSessionId.current = null
      questionSessionQuestionIdRef.current = null
      return Promise.resolve()
    }

    questionSessionSyncRef.current = questionSessionSyncRef.current.then(async () => {
      while (true) {
        const desiredQuestionId = desiredQuestionSessionQuestionIdRef.current || null
        const activeSessionId = questionSessionId.current
        const activeQuestionId = questionSessionQuestionIdRef.current || null
        const staleEnd = staleSessionEndRef.current

        if (activeSessionId && (staleEnd !== null || !desiredQuestionId || desiredQuestionId !== activeQuestionId)) {
          const closingSessionId = activeSessionId
          staleSessionEndRef.current = null
          try {
            await fetchJson(`/api/question-sessions/${closingSessionId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ended_ms_ago: questionSessionEndedMsAgo(lastActivityRef.current, staleEnd) }),
            })
          } catch {
            // ignore for now
          } finally {
            if (questionSessionId.current === closingSessionId) {
              questionSessionId.current = null
              questionSessionQuestionIdRef.current = null
            }
          }
          continue
        }

        if (!activeSessionId && desiredQuestionId && activeUserId) {
          // opening a question counts as activity so the end cap never lands before the start
          lastActivityRef.current = Date.now()
          staleSessionEndRef.current = null
          try {
            const session = await fetchJson('/api/question-sessions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                assignment_question_id: desiredQuestionId,
                user_id: activeUserId,
              }),
            })
            questionSessionId.current = session?.id ?? null
            questionSessionQuestionIdRef.current = questionSessionId.current ? desiredQuestionId : null
            if (questionSessionId.current) {
              scheduleIdleTimeoutRef.current()
            }
          } catch {
            /*
            give up for this attempt instead of hot-looping against a failing
            endpoint - the next activity/focus/question-switch event will retry.
            */
            break
          }
          continue
        }

        break
      }
    })

    return questionSessionSyncRef.current
  }, [activeUserId])

  useEffect(() => {
    let keepGoing = true

    const switchQuestionSession = async () => {
      if (!keepGoing) return
      desiredQuestionSessionQuestionIdRef.current = currentProof?.questionId || null
      await syncQuestionSession()
    }

    switchQuestionSession()

    return () => {
      keepGoing = false
      desiredQuestionSessionQuestionIdRef.current = null
      syncQuestionSession()
    }
  }, [currentProof?.questionId, syncQuestionSession])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined

    const clearIdleTimeout = () => {
      if (idleTimeoutIdRef.current) {
        clearTimeout(idleTimeoutIdRef.current)
        idleTimeoutIdRef.current = null
      }
    }

    const scheduleIdleTimeout = () => {
      clearIdleTimeout()
      if (!questionSessionId.current) return
      idleTimeoutIdRef.current = setTimeout(() => {
        desiredQuestionSessionQuestionIdRef.current = null
        syncQuestionSession()
      }, QUESTION_IDLE_TIMEOUT_MS)
    }
    scheduleIdleTimeoutRef.current = scheduleIdleTimeout

    const handleActivity = () => {
      const now = Date.now()
      // timers pause while a laptop sleeps so a session can outlive its idle window, close it at the cap
      if (questionSessionId.current && now - (lastActivityRef.current ?? now) > QUESTION_IDLE_TIMEOUT_MS) {
        staleSessionEndRef.current = lastActivityRef.current + QUESTION_IDLE_TIMEOUT_MS
        syncQuestionSession()
      }
      lastActivityRef.current = now
      /*
      an idle timeout (or a failed create) can leave no active session while
      the user is still on a question. keystrokes/clicks/scroll resume it -
      previously only a focus/visibility event or switching questions could.
      */
      if (!questionSessionId.current && currentProof?.questionId) {
        desiredQuestionSessionQuestionIdRef.current = currentProof.questionId
        syncQuestionSession()
      }
      scheduleIdleTimeout()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearIdleTimeout()
        desiredQuestionSessionQuestionIdRef.current = null
        syncQuestionSession()
      } else if (document.visibilityState === 'visible') {
        desiredQuestionSessionQuestionIdRef.current = currentProof?.questionId || null
        syncQuestionSession()
      }
    }

    const handleBlur = () => {
      clearIdleTimeout()
      desiredQuestionSessionQuestionIdRef.current = null
      syncQuestionSession()
    }

    const handleFocus = () => {
      handleActivity()
      desiredQuestionSessionQuestionIdRef.current = currentProof?.questionId || null
      syncQuestionSession()
    }

    window.addEventListener('keydown', handleActivity)
    window.addEventListener('click', handleActivity)
    window.addEventListener('mousemove', handleActivity)
    window.addEventListener('scroll', handleActivity)
    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    /*
    a normal PUT close request can't be relied on to finish before the page
    is torn down. sendBeacon queues a fire-and-forget POST that survives
    unload; pagehide (not beforeunload) covers tab close/navigation/refresh
    without blocking the back/forward cache.
    */
    const handlePageHide = () => {
      const activeSessionId = questionSessionId.current
      if (!activeSessionId || typeof navigator === 'undefined' || !navigator.sendBeacon) return
      const endedMsAgo = questionSessionEndedMsAgo(lastActivityRef.current, staleSessionEndRef.current)
      navigator.sendBeacon(
        `${API_CONFIG.baseUrl}/api/question-sessions/${activeSessionId}/close`,
        new URLSearchParams({ ended_ms_ago: endedMsAgo })
      )
    }
    window.addEventListener('pagehide', handlePageHide)

    // initialize timers when mounted
    handleActivity()

    return () => {
      clearIdleTimeout()
      scheduleIdleTimeoutRef.current = () => {}
      window.removeEventListener('keydown', handleActivity)
      window.removeEventListener('click', handleActivity)
      window.removeEventListener('mousemove', handleActivity)
      window.removeEventListener('scroll', handleActivity)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
    }
  }, [currentProof?.questionId, syncQuestionSession])

  const policySummary = useMemo(() => {
    if (!currentWorksheet?.policy) return []
    const policy = currentWorksheet.policy
    const lines = []
    const extensionLabel = policy?.extension_due_at
      ? formatEasternFromIso(policy.extension_due_at, { includeTime: true })
      : null
    const accommodationLabel = policy?.accommodation_due_at
      ? formatEasternFromIso(policy.accommodation_due_at, { includeTime: true })
      : null
    if (extensionLabel) lines.push({ label: 'Extension', value: extensionLabel })
    if (accommodationLabel) lines.push({ label: 'Accommodation', value: accommodationLabel })
    if (policy.late_penalty_waived) {
      lines.push({ label: 'Late penalty waived', value: null })
    }
    return lines
  }, [currentWorksheet?.policy, currentWorksheet?.due_at, currentWorksheet?.original_due_at])

  if (sheet.isLoading) {
    return <LoadingSpinner label="Loading assignment..." />
  }

  if (loadError) {
    return <div>{loadError}</div>
  }

  if (!currentWorksheet) {
    return <div>Worksheet not found</div>
  }

  return (
    <Box
      sx={{
        // keep the old baseline and let root scaling work
        '& .logic-engine': { fontSize: '1.25rem' },
      }}
    >
      <WorksheetTextbookSplit
        practiceId={currentWorksheet.id}
        activityKind={currentWorksheet.kind}
      >
        <WorksheetLayout
          subtitle={currentWorksheet.title || "Predicate Logic: Natural Deduction"}
          backTo={backTarget}
          completedProofs={sheet.completedProofs}
          isOverdue={progress.isOverdue}
          isLocked={currentWorksheet.isLocked ?? false}
          showPolicyInfo={false}
        >
          <ProblemTabs
            key={`worksheet-${currentWorksheet.id}`}
            sheet={sheet}
            progress={progress}
            policySummary={policySummary}
            isInstructorView={isInstructor}
            canSubmitWhileLocked={hasStaffAccess(user, sheet.course?.role)}
            logicSystem={sheet.logicSystem}
          />
        </WorksheetLayout>
      </WorksheetTextbookSplit>
    </Box>
  )
}

export default function Worksheet() {
  const runtime = useAppRuntime()
  return runtime.isSandbox ? <SandboxWorksheetContent /> : <RealWorksheetContent />
}
