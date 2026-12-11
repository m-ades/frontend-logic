import { computeTruthTableAnswer } from '@logic-app/logic-engine/truthTableAnswer.js'
import { parseArgumentLine } from '@logic-app/logic-engine/argumentLine.js'
import { buildSubmission, FITCH_ASSUMPTION_RULES } from '../components/problems/derivation/derivationUtils.js'
import { buildTruthTableStatePayload } from '../components/problems/truth-table/truthTableUi.js'
import { getSandboxAssignments, getSandboxPractices } from './mockData.js'

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS

// complete tables come from the engine so only the verdict and marked row carry the student's choices
const truthTableState = (truthTable, selection, witnessRow = null) => {
  const answer = computeTruthTableAnswer({ truthTable }, { notation: 'calgary' })
  const tables = answer.tables ?? (answer.conc ? [...answer.prems, answer.conc] : [answer])
  const rows = tables.map((table) => table.rows.map((row) => row.map((cell) => (cell ? 'T' : 'F'))))
  return buildTruthTableStatePayload(rows, selection, null, witnessRow)
}

const line = (formula, justification, dischargesScope = 0) => ({ formula, justification, dischargesScope })

// the same submission shape the derivation editor saves
const proofState = (premises, conclusion, body, { canonicalScopes = false } = {}) => buildSubmission(
  [...premises.map((formula) => ({ formula, justification: '', readOnly: true })), ...body],
  conclusion,
  premises,
  (formula) => formula,
  (justification) => justification,
  { nestedSubderivations: true, assumptionRules: FITCH_ASSUMPTION_RULES, canonicalScopes }
)

const submitted = (answerState, { at, minutes, attempts = 1, rawScore = 100 }) => ({
  ...answerState,
  attemptCount: attempts,
  lastSubmissionAt: at,
  lastStatus: rawScore === 100 ? 'correct' : rawScore > 0 ? 'partial' : 'incorrect',
  rawScore,
  activeMs: minutes * MINUTE_MS,
})

/*
a mid semester student who finished the first two assignments before their due dates
one argument table marks a row where the conclusion is true and one proof misuses DS
*/
export const buildSandboxSeed = (sessionStart) => {
  const [first, second] = getSandboxAssignments(sessionStart)
  const [connectives] = getSandboxPractices()
  const firstDone = Date.parse(first.due_at) - 30 * HOUR_MS
  const secondDone = Date.parse(second.due_at) - 20 * HOUR_MS
  const [equivalence, argument, neville] = first.proofs
  const [disjunctive, conditional, conjunction, misusedDs, extraction] = second.proofs
  const nevilleArgument = parseArgumentLine(neville.answer.argument)

  const questionStates = {
    [equivalence.id]: submitted(
      truthTableState(equivalence.truthTable, ['consistent', 'equivalent']),
      { at: firstDone - 50 * MINUTE_MS, minutes: 9 }
    ),
    [argument.id]: submitted(
      truthTableState(argument.truthTable, ['invalid'], 0),
      { at: firstDone - 25 * MINUTE_MS, minutes: 14, attempts: 3, rawScore: 67 }
    ),
    [neville.id]: submitted({
      argumentLine: neville.answer.argument,
      tableState: truthTableState({
        kind: 'argument',
        statements: [...nevilleArgument.premises, nevilleArgument.conclusion],
      }, ['valid']),
    }, { at: firstDone, minutes: 11 }),
    [disjunctive.id]: submitted(proofState(disjunctive.premises, disjunctive.conclusion, [
      line('E', 'DS 1, 3'),
      line('G', 'DS 2, 3'),
      line('E ∧ G', '∧I 4, 5'),
    ]), { at: secondDone - 70 * MINUTE_MS, minutes: 6 }),
    [conditional.id]: submitted(proofState(conditional.premises, conditional.conclusion, [
      line('¬M', 'AS'),
      line('N → M', 'DS 1, 2'),
      line('¬N', 'MT 3, 2'),
      line('¬M → ¬N', '→I 2-4', 1),
    ]), { at: secondDone - 55 * MINUTE_MS, minutes: 9, attempts: 2 }),
    [conjunction.id]: submitted(proofState(conjunction.premises, conjunction.conclusion, [
      line('¬N', 'MT 2, 3'),
      line('M ∨ N', '∧E 1'),
      line('M', 'DS 5, 4'),
      line('O ∨ P', '∧E 1'),
      line('O', 'DS 7, 3'),
      line('M ∧ O', '∧I 6, 8'),
    ]), { at: secondDone - 40 * MINUTE_MS, minutes: 12 }),
    [misusedDs.id]: submitted(proofState(misusedDs.premises, misusedDs.conclusion, [
      line('X ∧ Y', 'AS'),
      line('X', '∧E 4'),
      line('X ∧ Z', 'AS', 1),
      line('X', '∧E 6'),
      line('X', '∨E 1, 4-5, 6-7', 1),
      line('¬X ∨ ¬D', 'DeM 2'),
      line('¬D', 'DS 9, 8'),
      line('M', 'DS 3, 10'),
    ]), { at: secondDone - 15 * MINUTE_MS, minutes: 16, attempts: 2, rawScore: 0 }),
    [extraction.id]: submitted({
      argumentLine: 'L ↔ ¬O, L ∨ ¬O ∴ L',
      derivationState: proofState(extraction.premises, extraction.lines.at(-1), [
        { formula: '¬L', justification: 'AS', scopeDepth: 1, startsScope: true },
        { formula: '¬O', justification: 'DS 2, 3', scopeDepth: 1 },
        { formula: 'L', justification: '↔E 1, 4', scopeDepth: 1 },
        { formula: '⊥', justification: '¬E 5, 3', scopeDepth: 1 },
        { formula: '¬¬L', justification: '¬I 3-6', scopeDepth: 0 },
        { formula: 'L', justification: 'DNE 7', scopeDepth: 0 },
      ], { canonicalScopes: true }),
    }, { at: secondDone, minutes: 8 }),
    [connectives.proofs[1].id]: submitted({ ans: '¬(C ∨ G)' }, { at: firstDone - 2 * HOUR_MS, minutes: 3 }),
    [connectives.proofs[2].id]: submitted({ ans: 'C → D' }, { at: firstDone - 2 * HOUR_MS + 4 * MINUTE_MS, minutes: 4 }),
  }

  return {
    questionStates,
    completedQuestionIds: Object.keys(questionStates).filter((id) => questionStates[id].rawScore === 100),
  }
}
