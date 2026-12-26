import type { CheckerResult, SuccessStatus } from '@logic-app/logic-engine/checkerTypes.js'
import type { Id } from '../lib/mapQuestionToProof.ts'
import { fetchJson, getActiveUserId } from './api.ts'
import { trackSave } from './savesInFlight.js'

export const ASSIGNMENT_SUBMISSION_EVENT = 'assignment-submission'

export type AnswerStatus = Exclude<SuccessStatus, 'indeterminate'>

interface ValidateResponse {
  submission: { attempt: number }
  validation: CheckerResult
  attempt_limit: number
}

interface SubmissionDetail {
  assignmentQuestionId: Id
  attempt: number
  attemptLimit: number
  isCorrect: boolean
  score: number
}

// the worksheet listens for this to sync attempts and scores across problems
export function announceAssignmentSubmission(detail: SubmissionDetail) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(ASSIGNMENT_SUBMISSION_EVENT, { detail }))
}

export const isSandboxRuntime = () => (
  typeof window !== 'undefined' && window.location.pathname.startsWith('/sandbox')
)

const persistableAnswerState = (value: unknown): object => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value
  }
  return { ans: value }
}

export const buildPersistedSubmissionState = ({
  answerState,
  attemptCount,
  status,
  rawScore,
}: {
  answerState: unknown
  attemptCount: number
  status: AnswerStatus
  rawScore: number
}) => ({
  ...persistableAnswerState(answerState),
  attemptCount,
  lastSubmissionAt: Date.now(),
  lastStatus: status,
  rawScore,
})

export async function submitApiValidation({ assignmentQuestionId, submissionData }: {
  assignmentQuestionId: Id
  submissionData: unknown
}) {
  const request = fetchJson<ValidateResponse>('/api/validate/submission', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assignment_question_id: assignmentQuestionId,
      user_id: getActiveUserId(),
      submission_data: submissionData,
    }),
  })
  trackSave(request)
  const response = await request

  return {
    ...response.validation,
    assignmentQuestionId,
    attempt: response.submission.attempt,
    attemptLimit: response.attempt_limit,
  }
}
