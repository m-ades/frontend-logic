import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { fetchJson, getActiveUserId } from '../utils/api.js'
import { hasStaffAccess } from '../utils/auth.js'
import { worksheetQuery } from './useWarmWorksheets.js'
import { useAppRuntime } from './useAppRuntime.js'
import { useActiveLogicSystem } from './useActiveLogicSystem.js'
import { useProofState } from './useproofstate.js'
import { ASSIGNMENT_SUBMISSION_EVENT } from '../utils/submissionRuntime.js'
import { DEFAULT_LOGIC_SYSTEM, normalizeLogicSystem } from '../lib/logicSystems.js'
import { mapQuestionToProof, logicSystemForQuestionType } from '../lib/mapQuestionToProof.js'
import { savedStateFromSubmission } from '../lib/savedState.js'

const GRADE_QUERY_KEYS = ['user-grades', 'analytics-student', 'gradebook-summary']

function clampIndex(index, length) {
  return Math.max(0, Math.min(index, Math.max(0, length - 1)))
}

/*
purpose keeps worksheet data and question selection consistent
contract worksheet updates preserve the selected proof when it still exists
invariant the selected index is valid for the active worksheet after data changes
error behavior a missing selected proof falls back to the nearest valid index
*/
function worksheetViewReducer(state, action) {
  if (action.type === 'set-proof-index') {
    const nextIndex = typeof action.update === 'function'
      ? action.update(state.currentProofIndex)
      : action.update
    return nextIndex === state.currentProofIndex
      ? state
      : { ...state, currentProofIndex: nextIndex }
  }

  if (action.type === 'set-worksheet') {
    const nextWorksheet = typeof action.update === 'function'
      ? action.update(state.worksheet)
      : action.update
    if (nextWorksheet === state.worksheet) return state

    const selectedProofId = Number(nextWorksheet?.id) === Number(state.worksheet?.id)
      ? state.worksheet.proofs[state.currentProofIndex]?.id
      : null
    const selectedIndex = selectedProofId == null
      ? -1
      : nextWorksheet.proofs.findIndex((proof) => proof.id === selectedProofId)
    const currentProofIndex = selectedIndex >= 0
      ? selectedIndex
      : clampIndex(state.currentProofIndex, nextWorksheet?.proofs.length ?? 0)

    return { worksheet: nextWorksheet, currentProofIndex }
  }

  return state
}

// sandbox worksheets live in the browser store so progress reads straight from it
export function useSandboxWorksheet(assignmentId) {
  const { isInstructor, sandbox, instructorSandbox } = useAppRuntime()
  const store = isInstructor ? instructorSandbox : sandbox
  const assignment = isInstructor ? store?.getActivity?.(assignmentId) : store?.getAssignment?.(assignmentId)
  const courseLogicSystem = useActiveLogicSystem()
  // proofs take the course system the same way live worksheets do
  const worksheet = useMemo(() => (assignment ? {
    ...assignment,
    isLocked: Boolean(assignment.isLocked || assignment.submissionsClosed),
    proofs: (assignment.proofs || []).map((proof) => ({
      ...proof,
      logicSystem: logicSystemForQuestionType(proof.type, courseLogicSystem),
    })),
  } : null), [assignment, courseLogicSystem])
  const getQuestionState = store?.getQuestionState ?? (() => null)
  const isQuestionComplete = store?.isQuestionComplete ?? (() => false)
  const [currentProofIndex, setCurrentProofIndex] = useState(0)
  useEffect(() => setCurrentProofIndex(0), [assignmentId])

  const completedProofs = useMemo(
    () => new Set((worksheet?.proofs ?? []).filter((proof) => isQuestionComplete(proof.id)).map((proof) => proof.id)),
    [worksheet?.proofs, isQuestionComplete]
  )
  const questionScores = useMemo(() => {
    const scores = {}
    for (const proof of worksheet?.proofs || []) {
      const saved = getQuestionState(proof.id)
      const rawScore = Number(saved?.rawScore)
      if (Number.isFinite(rawScore)) scores[proof.questionId] = rawScore
      else if (saved?.lastStatus === 'incorrect') scores[proof.questionId] = 0
      else if (saved?.lastStatus === 'partial') scores[proof.questionId] = 50
      else if (isQuestionComplete(proof.id)) scores[proof.questionId] = 100
    }
    return scores
  }, [worksheet?.proofs, getQuestionState, isQuestionComplete])

  return {
    worksheet,
    currentProofIndex,
    setCurrentProofIndex,
    completedProofs,
    questionScores,
    onProofComplete: store?.markQuestionComplete ?? (() => undefined),
    getSavedProofState: getQuestionState,
    handleProofStateChange: (proofId, state) => store?.updateQuestionState?.(proofId, state),
  }
}

/*
load drafts and submissions and mark archived student worksheets read only
submissions sync attempts and scores and reaching the limit fetches the now visible answers
*/
export function useLiveWorksheet(assignmentId, { enabled = true } = {}) {
  const queryClient = useQueryClient()
  const currentWorksheetRef = useRef(null)
  const solutionRefreshRef = useRef(new Set())
  const [{ currentProofIndex, worksheet }, dispatchWorksheetView] = useReducer(
    worksheetViewReducer,
    { currentProofIndex: 0, worksheet: null }
  )
  const setCurrentProofIndex = useCallback((update) => {
    dispatchWorksheetView({ type: 'set-proof-index', update })
  }, [])
  const setWorksheet = useCallback((update) => {
    dispatchWorksheetView({ type: 'set-worksheet', update })
  }, [])
  const [isLoading, setIsLoading] = useState(true)
  const [settledRequestKey, setSettledRequestKey] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [questionScores, setQuestionScores] = useState({})
  const [completedProofs, setCompletedProofs] = useState(() => new Set())
  // the runtime carries course state in live and sandbox pages alike
  const { courseState, user } = useAppRuntime()
  const { activeCourseId, courses = [] } = courseState ?? {}
  const courseId = activeCourseId
  const courseIdForApi = activeCourseId ?? null
  const activeCourse = useMemo(
    () => courses.find((course) => Number(course.id) === Number(activeCourseId)),
    [courses, activeCourseId]
  )
  const courseLogicSystem = normalizeLogicSystem(
    activeCourse?.logicSystem ?? activeCourse?.logic_system,
    DEFAULT_LOGIC_SYSTEM
  )
  const activeUserId = getActiveUserId()
  const worksheetIdNum = parseInt(assignmentId)
  const worksheetRequestKey = enabled && courseIdForApi ? `${courseIdForApi}:${assignmentId ?? ''}` : null
  const currentWorksheet = worksheet?.id === worksheetIdNum ? worksheet : null
  currentWorksheetRef.current = currentWorksheet
  const { getSavedProofState, handleProofStateChange, initializeSavedProofStates } = useProofState()

  const onProofComplete = useCallback((proofId) => {
    setCompletedProofs((prev) => (prev.has(proofId) ? prev : new Set([...prev, proofId])))
  }, [])

  useEffect(() => {
    // course data can arrive after proofs are mapped
    setWorksheet((prev) => {
      if (!prev) return prev
      let didChange = false
      const proofs = prev.proofs.map((proof) => {
        const proofLogicSystem = logicSystemForQuestionType(proof.type, courseLogicSystem)
        if (proof.logicSystem === proofLogicSystem) return proof
        didChange = true
        return { ...proof, logicSystem: proofLogicSystem }
      })
      return didChange ? { ...prev, proofs } : prev
    })
  }, [courseLogicSystem])

  useEffect(() => {
    // reset to first problem on assignment change
    setCurrentProofIndex(0)
  }, [worksheetIdNum])

  const refreshQuestionSolutions = useCallback(async (assignmentId, questionId) => {
    if (!assignmentId || !questionId || !activeUserId) return
    if (solutionRefreshRef.current.has(questionId)) return
    solutionRefreshRef.current.add(questionId)
    try {
      const [response, submissions] = await Promise.all([
        fetchJson(`/api/assignments/${assignmentId}?userId=${activeUserId}`),
        fetchJson(`/api/assignments/${assignmentId}/submissions?userId=${activeUserId}`).catch(() => null),
      ])
      const questions = response.questions || []
      const assignmentInfo = response.assignment || { id: assignmentId }
      const targetQuestion = questions.find((question) => (
        Number(question?.id ?? question?.assignment_question_id) === Number(questionId)
      ))
      if (!targetQuestion) {
        setWorksheet((previous) => {
          if (Number(previous?.id) !== Number(assignmentId)) return previous
          const proofs = previous.proofs.filter(
            (proof) => Number(proof.questionId) !== Number(questionId)
          )
          return proofs.length === previous.proofs.length
            ? previous
            : { ...previous, proofs }
        })
        setQuestionScores((previous) => {
          const next = { ...previous }
          delete next[questionId]
          return next
        })
        return
      }
      const qIdNum = Number(questionId)
      let serverAttemptCount = null
      if (Array.isArray(submissions)) {
        serverAttemptCount = 0
        for (const s of submissions) {
          if (Number(s?.assignment_question_id) === qIdNum && Number.isFinite(s?.attempt)) {
            if (s.attempt > serverAttemptCount) serverAttemptCount = s.attempt
          }
        }
      }
      setWorksheet((previous) => {
        if (Number(previous?.id) !== Number(assignmentId)) return previous
        const proofs = previous.proofs.map((proof, idx) => {
          if (Number(proof.questionId) !== Number(questionId)) return proof
          const updated = mapQuestionToProof(targetQuestion, assignmentInfo, idx, courseLogicSystem)
          return {
            ...proof,
            ...updated,
            attemptCount: serverAttemptCount ?? proof.attemptCount ?? 0,
            attemptLimit: updated.attemptLimit ?? proof.attemptLimit,
          }
        })
        return { ...previous, proofs }
      })
    } catch {
      // ignore refresh errors
    } finally {
      solutionRefreshRef.current.delete(questionId)
    }
  }, [activeUserId, courseLogicSystem])

  const handleQuestionCreated = useCallback((assignmentId, createdQuestion) => {
    if (!assignmentId || !createdQuestion) return
    setWorksheet((previous) => {
      if (Number(previous?.id) !== Number(assignmentId)) return previous
      const exists = previous.proofs.some((proof) => Number(proof.questionId) === Number(createdQuestion.id))
      if (exists) return previous
      const nextProof = mapQuestionToProof(createdQuestion, previous, previous.proofs.length, courseLogicSystem)
      return { ...previous, proofs: [...previous.proofs, nextProof] }
    })
    const shown = currentWorksheetRef.current
    if (Number(shown?.id) === Number(assignmentId)) {
      setCurrentProofIndex(shown.proofs.length)
    }
  }, [courseLogicSystem, setCurrentProofIndex])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleSubmission = (event) => {
      const detail = event?.detail || {}
      const questionId = Number(detail.assignmentQuestionId ?? detail.assignment_question_id)
      const attempt = Number(detail.attempt)
      const attemptLimit = Number(detail.attemptLimit)
      const reachedLimit = Number.isFinite(attempt) && Number.isFinite(attemptLimit)
        && attempt >= attemptLimit
      const score = detail.score != null && Number.isFinite(Number(detail.score)) ? Number(detail.score) : null
      if (score != null && Number.isFinite(questionId)) {
        setQuestionScores((prev) => ({
          ...prev,
          [questionId]: Math.max(score, prev[questionId] ?? 0),
        }))
        // unmounted while the worksheet is open, so these only mark stale; the refetch happens on next mount
        GRADE_QUERY_KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      }
      if (Number.isFinite(questionId)) {
        // sync attempts
        setWorksheet((prev) => {
          if (!prev) return prev
          let didUpdate = false
          const proofs = prev.proofs.map((proof) => {
            if (proof.questionId !== questionId) return proof
            const attemptCount = Number.isFinite(detail.attempt)
              ? detail.attempt
              : (proof.attemptCount ?? 0) + 1
            const attemptLimit = Number.isFinite(detail.attemptLimit)
              ? detail.attemptLimit
              : proof.attemptLimit
            if (attemptCount === proof.attemptCount && attemptLimit === proof.attemptLimit) {
              return proof
            }
            didUpdate = true
            return { ...proof, attemptCount, attemptLimit }
          })
          return didUpdate ? { ...prev, proofs } : prev
        })
      }
      if (reachedLimit && Number.isFinite(questionId)) {
        const assignmentId = currentWorksheetRef.current?.id
        if (assignmentId) {
          refreshQuestionSolutions(assignmentId, questionId)
        }
      }
      // sidebar total is local only.
    }
    window.addEventListener(ASSIGNMENT_SUBMISSION_EVENT, handleSubmission)
    return () => window.removeEventListener(ASSIGNMENT_SUBMISSION_EVENT, handleSubmission)
  }, [refreshQuestionSolutions, queryClient])

  useEffect(() => {
    let isMounted = true

    const loadSavedStates = (worksheet, drafts, submissions) => {
      const questionIds = new Set()
      const proofMeta = {}

      worksheet.proofs.forEach((proof) => {
        if (proof.questionId) {
          questionIds.add(proof.questionId)
          proofMeta[proof.questionId] = proof
        }
      })

      const draftMap = new Map()
      drafts.forEach((draft) => {
        if (draft.user_id !== activeUserId) return
        if (!questionIds.has(draft.assignment_question_id)) return
        draftMap.set(draft.assignment_question_id, draft.draft_data)
      })

      const submissionMap = new Map()
      const correctQuestionIds = new Set()
      const attemptCountMap = new Map()
      const scoreByQuestion = new Map()
      submissions.forEach((submission) => {
        const questionId = Number(submission.assignment_question_id)
        const existing = submissionMap.get(questionId)
        if (!existing || new Date(submission.submitted_at) > new Date(existing.submitted_at)) {
          submissionMap.set(questionId, submission)
        }
        if (submission.is_correct) {
          correctQuestionIds.add(questionId)
        }
        const currentAttempt = attemptCountMap.get(questionId) || 0
        if (submission.attempt > currentAttempt) {
          attemptCountMap.set(questionId, submission.attempt)
        }
        const s = Number(submission.score)
        if (Number.isFinite(s)) {
          scoreByQuestion.set(questionId, Math.max(s, scoreByQuestion.get(questionId) ?? 0))
        }
      })

      const initialStates = {}
      questionIds.forEach((questionId) => {
        const proof = proofMeta[questionId]
        if (!proof) return
        if (draftMap.has(questionId)) {
          initialStates[proof.id] = draftMap.get(questionId)
          return
        }

        const submission = submissionMap.get(questionId)
        if (!submission?.submission_data) return
        const restored = savedStateFromSubmission(proof, submission.submission_data)
        if (restored) initialStates[proof.id] = restored
      })

      initializeSavedProofStates(initialStates)
      const completedProofIds = new Set()
      questionIds.forEach((questionId) => {
        if (!correctQuestionIds.has(questionId)) return
        const proof = proofMeta[questionId]
        if (!proof) return
        completedProofIds.add(proof.id)
      })
      return { attemptCountMap, completedProofIds, scoreByQuestion }
    }

    const loadWorksheetDetails = async (assignmentId) => {
      const query = worksheetQuery(assignmentId, activeUserId)
      const { detail, drafts, submissions } = await queryClient.fetchQuery(query)
      // a prefetched copy is single use so coming back later reloads saved answers
      queryClient.removeQueries({ queryKey: query.queryKey })
      const assignmentInfo = detail.assignment
      // another class's assignment would map under this class's logic system
      if (Number(assignmentInfo?.course_id) !== Number(courseIdForApi)) return null
      const questions = detail.questions || []
      const policy = detail.policy || null
      const originalDueAt = assignmentInfo.due_at ?? assignmentInfo.due_date ?? null
      const effectiveDueAt = policy?.due_at ?? originalDueAt
      const worksheet = {
        id: assignmentInfo.id,
        title: assignmentInfo.title,
        kind: assignmentInfo.kind,
        due_at: effectiveDueAt,
        original_due_at: originalDueAt,
        policy,
        isLocked: assignmentInfo.is_locked ?? false,
        groupQuestionsByType: assignmentInfo.group_questions_by_type ?? false,
        proofs: questions.map((question, idx) =>
          mapQuestionToProof(question, assignmentInfo, idx, courseLogicSystem)
        ),
      }
      const { attemptCountMap, completedProofIds, scoreByQuestion } = loadSavedStates(worksheet, drafts, submissions)
      setCompletedProofs(completedProofIds)
      if (scoreByQuestion?.size) {
        setQuestionScores((prev) => ({
          ...prev,
          ...Object.fromEntries(scoreByQuestion),
        }))
      }
      return {
        ...worksheet,
        proofs: worksheet.proofs.map((proof) => ({
          ...proof,
          attemptCount: attemptCountMap?.get(proof.questionId) ?? 0,
        })),
      }
    }

    const loadWorksheet = async () => {
      setLoadError('')
      setIsLoading(true)
      try {
        if (!courseIdForApi) return
        // reruns like a logic system change keep the loaded worksheet
        if (currentWorksheetRef.current) return
        const loadedWorksheet = await loadWorksheetDetails(worksheetIdNum)
        if (isMounted) {
          setWorksheet(loadedWorksheet)
        }
      } catch (error) {
        if (isMounted) {
          console.warn('Failed to load worksheet', error)
          const notAvailable = error?.status === 403 || error?.status === 404
          setLoadError(notAvailable
            ? 'This assignment is not available.'
            : 'Failed to load this assignment.')
          setWorksheet(null)
        }
      } finally {
        if (isMounted) {
          setSettledRequestKey(worksheetRequestKey)
          setIsLoading(false)
        }
      }
    }

    if (enabled) loadWorksheet()

    return () => {
      isMounted = false
    }
  }, [activeUserId, courseId, courseLogicSystem, enabled, worksheetIdNum, worksheetRequestKey])

  return {
    worksheet: currentWorksheet,
    currentProofIndex,
    setCurrentProofIndex,
    // terminal states belong only to the course and worksheet request that produced them
    isLoading: !worksheetRequestKey || isLoading || settledRequestKey !== worksheetRequestKey,
    loadError,
    completedProofs,
    questionScores,
    onProofComplete,
    getSavedProofState,
    handleProofStateChange,
    onQuestionSaved: (questionId) => currentWorksheet?.id && refreshQuestionSolutions(currentWorksheet.id, questionId),
    onQuestionCreated: handleQuestionCreated,
    course: activeCourse,
    readOnly: activeCourse?.status === 'past' && !hasStaffAccess(user, activeCourse.role),
    logicSystem: courseLogicSystem,
  }
}
