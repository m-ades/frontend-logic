import type { ProblemProof } from './mapQuestionToProof.ts'

interface Classification {
  mcans?: unknown[]
  taut?: unknown
  contra?: unknown
  valid?: unknown
  equiv?: unknown
}

interface StoredTable {
  rows?: unknown[][]
}

interface StoredTables extends Classification {
  lefts?: StoredTable[]
  right?: StoredTable
}

interface RowState {
  row?: unknown[]
  compound?: unknown
}

interface SandboxState {
  ans?: unknown
  answers?: unknown[]
  sandboxRow?: unknown[]
  sandboxRows?: unknown[]
}

// every shape a submission has been stored in, nothing checked them so test lists before use
interface StoredSubmission extends StoredTables, RowState, SandboxState {
  answer?: unknown
  ind?: unknown
  argumentLine?: string
  argument?: string
  translations?: string[]
  chosenConclusion?: number | null
  tableAns?: StoredTables
  proof?: unknown
  derivationState?: unknown
}

type TruthSymbol = 'T' | 'F' | 'U' | ''

interface TruthTableState extends Classification {
  tables: { rows: TruthSymbol[][] }[]
}

interface SavedState extends Partial<TruthTableState>, RowState, SandboxState {
  argumentLine?: string
  tableState?: TruthTableState
  derivationState?: unknown
}

const toSymbol = (value: unknown): TruthSymbol => {
  if (value === true || value === 'T' || value === 't' || value === 1 || value === '1') return 'T'
  if (value === false || value === 'F' || value === 'f' || value === 0 || value === '0') return 'F'
  if (value === 'U' || value === 'u' || value === '?') return 'U'
  return ''
}

const buildTruthTableState = (lefts: StoredTable[], right: StoredTable, data: StoredTables): TruthTableState => {
  const mapRows = (rows: unknown[][] = []) => rows.map((row) => row.map(toSymbol))
  const state: TruthTableState = { tables: [...lefts, right].map((table) => ({ rows: mapRows(table.rows) })) }
  if (Array.isArray(data.mcans)) state.mcans = data.mcans
  for (const key of ['taut', 'contra', 'valid', 'equiv'] as const) {
    if (data[key] !== undefined) state[key] = data[key]
  }
  return state
}

// older combo submissions stored separate translations and the conclusion index
const argumentLineOf = (data: StoredSubmission) => {
  const argumentLine = data.argumentLine ?? data.argument ?? ''
  const translations = Array.isArray(data.translations) ? data.translations : []
  const chosenConclusion = data.chosenConclusion ?? null
  if (argumentLine || translations.length === 0 || chosenConclusion === null) return argumentLine
  const premises = translations.filter((_, idx) => idx !== chosenConclusion)
  const conclusion = translations[chosenConclusion] ?? ''
  return premises.length && conclusion ? `${premises.join(' / ')} // ${conclusion}` : argumentLine
}

const derivationStateOf = (data: StoredSubmission) => data.derivationState ?? (data.proof ? { ans: data.proof } : null)

// the answer state a problem restores from its last submission when it has no draft
export function savedStateFromSubmission(proof: ProblemProof, submission: unknown): SavedState | undefined {
  const data: StoredSubmission = submission !== null && typeof submission === 'object' ? submission : {}
  switch (proof.type) {
    case 'truth-table': {
      const { kind } = proof.truthTable
      if (kind === 'formula') return data.right ? buildTruthTableState([], data.right, data) : undefined
      if (kind !== 'equivalence' && kind !== 'argument') return undefined
      return data.lefts?.length && data.right ? buildTruthTableState(data.lefts, data.right, data) : undefined
    }
    case 'single-row-truth-table':
      return Array.isArray(data.row) ? { row: data.row.map(toSymbol), compound: toSymbol(data.compound) } : undefined
    case 'partial-truth-table':
      return Array.isArray(data.row) ? { row: data.row.map(toSymbol) } : undefined
    case 'combo-translation-truth-table': {
      const state: SavedState = { argumentLine: argumentLineOf(data) }
      if (data.tableAns?.lefts && data.tableAns.right) {
        state.tableState = buildTruthTableState(data.tableAns.lefts, data.tableAns.right, data.tableAns)
      }
      return state
    }
    case 'combo-translation-derivation': {
      const state: SavedState = { argumentLine: argumentLineOf(data) }
      const derivationState = derivationStateOf(data) ?? data.ans
      if (derivationState) state.derivationState = derivationState
      return state
    }
    case 'proof-argument-extraction':
      return { argumentLine: data.argumentLine ?? data.argument ?? '', derivationState: derivationStateOf(data) }
    case 'indirect-truth-table':
    case 'nonclassical-truth-table':
      if (data !== submission) return { ans: submission }
      return {
        ans: data.ans ?? data.answer ?? (Array.isArray(data.answers) ? data.answers[0] : ''),
        answers: Array.isArray(data.answers) ? data.answers : undefined,
        sandboxRow: Array.isArray(data.sandboxRow) ? data.sandboxRow : [],
        sandboxRows: Array.isArray(data.sandboxRows) ? data.sandboxRows : [],
      }
    case 'derivation':
      return data.ans || data.ind ? data : { ans: submission }
    case 'symbolic-translation':
    case 'multiple-choice':
    case 'evaluate-truth':
    case 'unsupported':
      return { ans: submission }
  }
}
