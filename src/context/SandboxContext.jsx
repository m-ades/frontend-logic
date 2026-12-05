import { withQuestionProgress } from './sandboxProgress.js'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  SANDBOX_COURSE,
  getSandboxAssignments,
  getSandboxPractices,
  SANDBOX_USER,
} from '../sandbox/mockData.js'
import { buildGradebookSummary, buildStudentDashboard, isPastDue } from '../sandbox/sandboxAnalytics.js'

const STORAGE_KEY = 'logicapp_sandbox_state_v2'
const SandboxContext = createContext(null)

const readStoredState = () => {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

// the seed pulls in the checkers so it only loads once someone opens the sandbox
const createInitialState = async () => {
  const { buildSandboxSeed } = await import('../sandbox/sandboxSeed.js')
  const sessionStart = Date.now()
  return { activeCourseId: SANDBOX_COURSE.id, sessionStart, ...buildSandboxSeed(sessionStart) }
}

// answered and completed count submissions the way the live assignment list does
const withProgress = (activity, questionStates) => {
  const proofs = activity.proofs.map((proof) => {
    const saved = questionStates[proof.id] || {}
    return {
      ...proof,
      attemptCount: Number(saved.attemptCount) || 0,
      rawScore: Number(saved.rawScore) || 0,
      activeMs: Number(saved.activeMs) || 0,
      lastSubmissionAt: saved.lastSubmissionAt,
    }
  })
  const submitted = proofs.filter((proof) => proof.attemptCount > 0)
  return {
    ...activity,
    proofs,
    question_count: proofs.length,
    answered_count: submitted.length,
    attempted: submitted.length > 0,
    completed: submitted.length === proofs.length,
    submitted_at: submitted.length > 0 ? new Date(Math.max(...submitted.map((proof) => proof.lastSubmissionAt))).toISOString() : null,
    // the server refuses student submissions past the cutoff so the demo locks the sheet instead
    submissionsClosed: isPastDue(activity),
  }
}

export function SandboxProvider({ children }) {
  const [state, setState] = useState(readStoredState)

  useEffect(() => {
    if (!state) createInitialState().then(setState)
  }, [state])

  return state ? <SandboxStore state={state} setState={setState}>{children}</SandboxStore> : null
}

function SandboxStore({ state, setState, children }) {
  useEffect(() => {
    if (typeof window === 'undefined') return
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  const completedQuestionIds = useMemo(
    () => new Set(state.completedQuestionIds || []),
    [state.completedQuestionIds]
  )
  const questionStateMap = useMemo(
    () => state.questionStates || {},
    [state.questionStates]
  )

  const assignments = useMemo(
    () => getSandboxAssignments(state.sessionStart).map((assignment) => withProgress(assignment, questionStateMap)),
    [questionStateMap, state.sessionStart]
  )

  const assignmentsById = useMemo(
    () => new Map(assignments.map((assignment) => [String(assignment.id), assignment])),
    [assignments]
  )
  const practices = useMemo(
    () => getSandboxPractices().map((practice) => withProgress(practice, questionStateMap)),
    [questionStateMap]
  )
  const practicesById = useMemo(
    () => new Map(practices.map((practice) => [String(practice.id), practice])),
    [practices]
  )

  // a grade row exists from the first submission like the live assignment_grades table, each question is worth 100 points
  const grades = useMemo(
    () => assignments.filter((assignment) => assignment.attempted).map((assignment) => {
      const score = assignment.proofs.reduce((sum, proof) => sum + proof.rawScore, 0)
      return {
        assignment_id: assignment.id,
        max_score: assignment.total_points,
        raw_score: score,
        final_score: score,
        graded_at: assignment.submitted_at,
        graded_by: 'sandbox-checker',
        Assignment: assignment,
      }
    }),
    [assignments]
  )

  const { dashboardAnalytics, dashboardGradebookSummary } = useMemo(() => {
    const now = Date.now()
    return {
      dashboardAnalytics: buildStudentDashboard(assignments, grades, now),
      dashboardGradebookSummary: buildGradebookSummary(assignments, grades, now),
    }
  }, [assignments, grades])

  const updateQuestionState = (questionId, nextState) => {
    setState((prev) => withQuestionProgress(prev, questionId, nextState, { trackTime: true }))
  }

  const markQuestionComplete = (questionId) => {
    setState((prev) => withQuestionProgress(prev, questionId, undefined, { complete: true, trackTime: true }))
  }

  const value = {
    user: SANDBOX_USER,
    courses: [SANDBOX_COURSE],
    activeCourseId: state.activeCourseId || SANDBOX_COURSE.id,
    assignments,
    practices,
    grades,
    dashboardAnalytics,
    dashboardGradebookSummary,
    getAssignment: (assignmentId) => (
      assignmentsById.get(String(assignmentId))
      || practicesById.get(String(assignmentId))
      || null
    ),
    getQuestionState: (questionId) => state.questionStates?.[questionId] || null,
    isQuestionComplete: (questionId) => completedQuestionIds.has(questionId),
    updateQuestionState,
    markQuestionComplete,
    setActiveCourseId: (courseId) => {
      setState((prev) => ({ ...prev, activeCourseId: courseId }))
    },
  }

  return (
    <SandboxContext.Provider value={value}>
      {children}
    </SandboxContext.Provider>
  )
}

export function useSandbox() {
  const context = useContext(SandboxContext)
  if (!context) {
    throw new Error('useSandbox must be used within SandboxProvider')
  }
  return context
}
