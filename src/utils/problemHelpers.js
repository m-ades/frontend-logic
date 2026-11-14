import { formatNumber, roundNumber } from './numberUtils.js'
// problem/grade display and submission response

const PARTIAL_CREDIT_TYPES = [
  'truth-table',
  'combo-translation-truth-table',
  'combo-translation-derivation',
]

// numeric score from validate response (top-level or submission)
export function getSubmissionScore(resp) {
  const raw = resp?.score ?? resp?.submission?.score
  return raw != null && Number.isFinite(Number(raw)) ? Number(raw) : null
}

// allow partial score in sidebar for this proof type
export function allowPartialForProof(proof, rawScore) {
  if (proof?.partialCredit) return true
  const hasScore = rawScore != null && Number.isFinite(Number(rawScore))
  return Boolean(
    hasScore &&
    rawScore > 0 &&
    rawScore < 100 &&
    proof?.type &&
    PARTIAL_CREDIT_TYPES.includes(proof.type)
  )
}

// score to show (0, 100, or raw) per proof
export function displayScoreForProof(proof, rawScore) {
  const hasScore = rawScore != null && Number.isFinite(Number(rawScore))
  if (!hasScore) return rawScore
  if (allowPartialForProof(proof, rawScore)) return Number(rawScore)
  return rawScore >= 100 ? 100 : 0
}

// grade from each question's best score like the server, completion from solved questions
export function worksheetProgress(worksheet, completedProofs, questionScores) {
  const proofs = worksheet?.proofs ?? []
  const total = proofs.length
  const solved = proofs.filter((proof) => completedProofs.has(proof.id)).length
  const earned = proofs.reduce((sum, proof) => {
    const display = displayScoreForProof(proof, questionScores[proof.questionId])
    return sum + (display != null && Number.isFinite(Number(display)) ? Number(display) : 0)
  }, 0)
  const dueAt = worksheet?.due_at ?? worksheet?.dueAt ?? worksheet?.due_date
  const dueDate = dueAt ? new Date(dueAt) : null
  return {
    total,
    completionPercent: total > 0 ? roundNumber((solved / total) * 100) : 0,
    gradeLabel: total > 0 ? `${formatNumber((earned / (total * 100)) * 100)}%` : '—',
    isOverdue: dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate < new Date() : false,
  }
}
