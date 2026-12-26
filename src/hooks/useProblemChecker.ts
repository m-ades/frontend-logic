import { useCallback, useEffect, useState } from 'react'
import type { CheckerResult, SuccessStatus } from '@logic-app/logic-engine/checkerTypes.js'
import type { QuestionOptions, StoredQuestion } from '@logic-app/logic-engine/question.js'
import { localCheck } from '../lib/logic-engine/common.ts'
import type { ProblemProof } from '../lib/mapQuestionToProof.ts'
import { useProblem } from '../components/problems/ProblemContext.jsx'
import { getNotation } from '../lib/logicSystems.js'
import { ApiError } from '../utils/api.ts'
import { announceAssignmentSubmission, buildPersistedSubmissionState, isSandboxRuntime, submitApiValidation } from '../utils/submissionRuntime.ts'
import type { AnswerStatus } from '../utils/submissionRuntime.ts'

type CheckStatus = AnswerStatus | 'unanswered' | 'malfunction'
type Verdict = Pick<CheckerResult, 'successstatus' | 'score' | 'message' | 'transmessage'>
type Grade = (submission: unknown) => Promise<Verdict | false>

interface ProblemContextValue {
  problem?: Partial<ProblemProof>
  solved?: boolean
  onSolved?: () => void
  isAssignmentLocked?: boolean
}

interface ProblemCheckerSettings {
  answer?: unknown
  question?: StoredQuestion
  options?: QuestionOptions
  getAnswer?: () => unknown
  getState?: () => unknown
  gradeLocally?: Grade
  isIncomplete?: boolean
  reset?: () => unknown
  onStateChange?: (state: unknown) => void
  hasSolution?: boolean
  formatMessage?: (text: string, status: AnswerStatus) => string
}

const DEFAULT_MESSAGES: Record<AnswerStatus, string> = { correct: 'Correct!', partial: 'Partially correct.', incorrect: 'Incorrect.' }

const answerStatus = (status: SuccessStatus, score: number): AnswerStatus => {
  switch (status) {
    case 'correct':
    case 'partial':
      return status
    case 'incorrect':
    // the translation checker can't settle every equivalence and those count as incorrect
    case 'indeterminate':
      return score > 0 && score < 100 ? 'partial' : 'incorrect'
  }
}

/*
one submit pipeline for every problem type
assignments grade on the server and practice grades locally with the engine or gradeLocally
attempts sync from the problem and never go down so a late prop cannot undo a submission
*/
export function useProblemChecker({
  answer,
  question,
  options,
  getAnswer,
  getState,
  gradeLocally,
  isIncomplete = false,
  reset,
  onStateChange,
  hasSolution = true,
  formatMessage = (text) => text,
}: ProblemCheckerSettings = {}) {
  const { problem = {}, solved = false, onSolved, isAssignmentLocked = false }: ProblemContextValue = useProblem()
  const [status, setStatus] = useState<CheckStatus>('unanswered')
  const [message, setMessage] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [attemptCount, setAttemptCount] = useState(problem.attemptCount ?? 0)
  const [attemptLimit, setAttemptLimit] = useState(problem.attemptLimit ?? 3)
  const isLocked = attemptCount >= attemptLimit
  // status resets on remount so the server's correct flag keeps the answer hidden
  const isSolved = solved || status === 'correct'
  const showSolution = isLocked && !isSolved && hasSolution

  useEffect(() => {
    const { attemptCount: loadedCount } = problem
    if (typeof loadedCount === 'number') setAttemptCount((prev) => Math.max(prev, loadedCount))
  }, [problem.attemptCount])
  useEffect(() => {
    if (typeof problem.attemptLimit === 'number') setAttemptLimit(problem.attemptLimit)
  }, [problem.attemptLimit])

  const show = (nextStatus: CheckStatus, text: string) => {
    setStatus(nextStatus)
    setMessage(text)
  }

  // editing the answer or closing the banner clears the last verdict
  const dismiss = useCallback(() => show('unanswered', ''), [])

  const gradeWithEngine: Grade = async (submission) => {
    // question options beat the caller's and the course system beats both, the order validateLogicProblem uses
    const engineOptions = problem.logicSystem
      ? { ...options, ...question?.options, logicSystem: problem.logicSystem, notation: getNotation(problem.logicSystem) }
      : options
    return localCheck({
      myanswer: answer,
      myproblemtype: problem.type,
      myquestion: question,
      options: engineOptions,
      partialcredit: Boolean(problem.partialCredit),
      getAnswer: () => submission,
    })
  }

  const check = async (submission = getAnswer?.(), grade = gradeLocally ?? gradeWithEngine) => {
    if (isChecking || isIncomplete || isLocked || isAssignmentLocked) return
    setIsChecking(true)
    try {
      const { questionId } = problem
      const submitted = questionId && !isSandboxRuntime()
        ? await submitApiValidation({ assignmentQuestionId: questionId, submissionData: submission })
        : null
      const result = submitted ?? await grade(submission)
      if (!result) {
        show('malfunction', 'Error checking answer')
        return
      }
      const nextStatus = answerStatus(result.successstatus, result.score)
      const rawScore = submitted ? submitted.score : nextStatus === 'correct' ? 100 : nextStatus === 'partial' ? result.score : 0
      const nextAttempt = submitted ? submitted.attempt : Math.min(attemptCount + 1, attemptLimit)
      if (submitted) setAttemptLimit(submitted.attemptLimit)
      setAttemptCount(nextAttempt)
      onStateChange?.(buildPersistedSubmissionState({
        answerState: getState ? getState() : submission,
        attemptCount: nextAttempt,
        status: nextStatus,
        rawScore,
      }))
      if (submitted) {
        announceAssignmentSubmission({
          assignmentQuestionId: submitted.assignmentQuestionId,
          attempt: submitted.attempt,
          attemptLimit: submitted.attemptLimit,
          isCorrect: nextStatus === 'correct',
          score: rawScore,
        })
      }
      const text = result.message || result.transmessage
      show(nextStatus, nextStatus === 'correct' ? DEFAULT_MESSAGES.correct : formatMessage(text || DEFAULT_MESSAGES[nextStatus], nextStatus))
      if (nextStatus === 'correct') onSolved?.()
      return nextStatus
    } catch (err) {
      // a wrong attempt number is a 400 too so only the message tells the limit apart
      if (err instanceof ApiError && err.status === 400 && err.message.includes('Attempt limit exceeded')) {
        setAttemptCount((prev) => Math.max(prev, attemptLimit))
        show('incorrect', 'Attempt limit reached.')
      } else {
        show('malfunction', 'Error submitting answer')
      }
    } finally {
      setIsChecking(false)
    }
  }

  // reset may return the state to save, otherwise the answer is cleared
  const startOver = () => {
    if (isLocked) return
    const cleared = reset?.()
    show('unanswered', '')
    onStateChange?.(cleared ?? { ans: undefined })
  }

  return {
    status,
    message,
    isChecking,
    check,
    startOver,
    dismiss,
    attemptCount,
    attemptLimit,
    isLocked,
    isSolved,
    isIncomplete,
    showSolution,
    report: show,
  }
}
