const normalizeQuestionState = (value) => (
  value && typeof value === 'object' && !Array.isArray(value) ? value : { ans: value }
)

// rough match for the api's 10 minute break rule, gaps between edits over it don't count
const WORK_BREAK_MS = 10 * 60000
const addWorkTime = (previous, now) => {
  const gap = now - Number(previous.lastTouchedAt)
  return (Number(previous.activeMs) || 0) + (gap > 0 && gap <= WORK_BREAK_MS ? gap : 0)
}

/*
records an answer or a completion in either sandbox's stored progress
only the student sandbox counts working time like the real dashboard does
*/
export const withQuestionProgress = (state, questionId, answerState, { complete = false, trackTime = false } = {}) => {
  const now = Date.now()
  const previous = normalizeQuestionState(state.questionStates?.[questionId] || {})
  return {
    ...state,
    ...(complete && { completedQuestionIds: [...new Set([...(state.completedQuestionIds || []), questionId])] }),
    questionStates: {
      ...state.questionStates,
      [questionId]: {
        ...previous,
        ...(answerState !== undefined && normalizeQuestionState(answerState)),
        startedAt: previous.startedAt ?? now,
        ...(complete && { completedAt: previous.completedAt ?? now }),
        lastTouchedAt: now,
        ...(trackTime && { activeMs: addWorkTime(previous, now) }),
      },
    },
  }
}
