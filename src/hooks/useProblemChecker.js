import { useCallback, useEffect, useState } from 'react'
import { localCheck } from '../lib/logic-engine/common.js'
import { useProblem } from '../components/problems/ProblemContext.jsx'
import { getNotation } from '../lib/logicSystems.js'
import { announceAssignmentSubmission, buildPersistedSubmissionState, shouldUseApiValidation, submitApiValidation } from '../utils/submissionRuntime.js'

const DEFAULT_MESSAGES = { correct: 'Correct!', partial: 'Partially correct.', incorrect: 'Incorrect.' }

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
} = {}) {
  const { problem = {}, solved = false, onSolved, isAssignmentLocked = false } = useProblem()
  const [status, setStatus] = useState('unanswered')
  const [message, setMessage] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [attemptCount, setAttemptCount] = useState(problem.attemptCount ?? 0)
  const [attemptLimit, setAttemptLimit] = useState(problem.attemptLimit ?? 3)
  const isLocked = attemptCount >= attemptLimit
  // status resets on remount so the server's correct flag keeps the answer hidden
  const isSolved = solved || status === 'correct'
  const showSolution = isLocked && !isSolved && hasSolution

  useEffect(() => {
    if (typeof problem.attemptCount === 'number') setAttemptCount((prev) => Math.max(prev, problem.attemptCount))
  }, [problem.attemptCount])
  useEffect(() => {
    if (typeof problem.attemptLimit === 'number') setAttemptLimit(problem.attemptLimit)
  }, [problem.attemptLimit])

  const show = (nextStatus, text) => {
    setStatus(nextStatus)
    setMessage(text)
  }

  // editing the answer or closing the banner clears the last verdict
  const dismiss = useCallback(() => show('unanswered', ''), [])

  const gradeWithEngine = async (submission) => {
    // question options beat the caller's and the course system beats both, the order validateLogicProblem uses
    const engineOptions = problem.logicSystem
      ? { ...options, ...question?.options, logicSystem: problem.logicSystem, notation: getNotation(problem.logicSystem) }
      : options
    const result = await localCheck({
      myanswer: answer,
      myproblemtype: problem.type,
      myquestion: question,
      options: engineOptions,
      getAnswer: () => submission,
      getIndicatorStatus: () => ({ savestatus: 'unsaved' }),
      setIndicator: () => {},
    })
    return result?.successstatus ? { ...result, message: result.message || result.transmessage } : null
  }

  const check = async (submission = getAnswer?.(), grade = gradeLocally ?? gradeWithEngine) => {
    if (isChecking || isIncomplete || isLocked || isAssignmentLocked) return
    setIsChecking(true)
    try {
      const remote = shouldUseApiValidation(problem.questionId)
      const result = remote
        ? await submitApiValidation({ assignmentQuestionId: problem.questionId, submissionData: submission })
        : await grade(submission)
      if (!result) {
        show('malfunction', 'Error checking answer')
        return
      }
      const score = remote ? result.rawScore : result.score
      const nextStatus = ['correct', 'partial', 'malfunction'].includes(result.successstatus)
        ? result.successstatus
        : score > 0 && score < 100 ? 'partial' : 'incorrect'
      const rawScore = remote ? score : nextStatus === 'correct' ? 100 : nextStatus === 'partial' ? score : 0
      const nextAttempt = remote ? (result.attempt ?? attemptCount + 1) : Math.min(attemptCount + 1, attemptLimit)
      if (remote && typeof result.attemptLimit === 'number') setAttemptLimit(result.attemptLimit)
      setAttemptCount(nextAttempt)
      onStateChange?.(buildPersistedSubmissionState({
        answerState: getState ? getState() : submission,
        attemptCount: nextAttempt,
        status: nextStatus,
        rawScore,
      }))
      if (remote) {
        announceAssignmentSubmission({
          assignmentQuestionId: problem.questionId,
          attempt: result.attempt,
          attemptLimit: result.attemptLimit,
          isCorrect: nextStatus === 'correct',
          score: rawScore,
        })
      }
      const text = remote ? (result.validation?.message || result.validation?.transmessage) : result.message
      show(nextStatus, nextStatus === 'correct' ? DEFAULT_MESSAGES.correct : formatMessage(text || DEFAULT_MESSAGES[nextStatus] || DEFAULT_MESSAGES.incorrect, nextStatus))
      if (nextStatus === 'correct') onSolved?.()
      return nextStatus
    } catch (err) {
      if (String(err || '').includes('Attempt limit exceeded')) {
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
