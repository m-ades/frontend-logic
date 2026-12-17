import type { ProblemType } from './mapQuestionToProof.ts'

interface MenuEntry {
  label: string
  section: string
  blank: object
}

// every creatable question type in menu order with its labels and blank question
const MENU: Record<ProblemType, MenuEntry> = {
  derivation: { label: 'Derivation', section: 'Derivations', blank: { premises: [], conclusion: '' } },
  'truth-table': { label: 'Truth table', section: 'Truth tables', blank: { truthTable: { kind: 'formula', statement: '', options: {} } } },
  'partial-truth-table': { label: 'Partial truth table', section: 'Partial truth tables', blank: { partialTruthTable: { statement: '', row: [] } } },
  'single-row-truth-table': { label: 'Single-row truth table', section: 'Single-row truth tables', blank: { singleRowTruthTable: { statement: '', interpretation: {}, prompt: '' } } },
  'indirect-truth-table': { label: 'Indirect truth table', section: 'Indirect truth tables', blank: { indirectTruthTable: { prompt: '', argument: { premises: [], conclusion: '' }, questions: [{ prompt: '', choices: [''], answerIndex: 0 }] } } },
  'nonclassical-truth-table': { label: 'Nonclassical truth table', section: 'Nonclassical truth tables', blank: { nonclassicalTruthTable: { prompt: '', argument: { premises: [], conclusion: '' }, questions: [{ prompt: '', choices: [''], answerIndex: 0 }], truthValueToggle: ['T', 'F', 'N'] } } },
  'symbolic-translation': { label: 'Symbolic translation', section: 'Translation', blank: { translation: { prompt: '', symbolizationKey: [] }, answer: '' } },
  'multiple-choice': { label: 'Multiple choice', section: 'Multiple choice', blank: { multipleChoice: { prompt: '', choices: ['', ''] }, answer: 0 } },
  'evaluate-truth': { label: 'Evaluate truth', section: 'Evaluate truth', blank: { evaluateTruth: '', answer: false } },
  'combo-translation-truth-table': { label: 'Translation and truth table', section: 'Translation and truth tables', blank: { comboTranslationTruthTable: { prompt: '' }, answer: '' } },
  'combo-translation-derivation': { label: 'Translation and derivation', section: 'Translation and derivations', blank: { comboTranslationDerivation: { prompt: '' }, answer: '' } },
  'proof-argument-extraction': { label: 'Proof argument extraction', section: 'Proof Argument Extraction', blank: { premises: [], lines: [''] } },
}

export const PROBLEM_TYPES = Object.entries(MENU).map(([type, { label }]) => ({ type, label }))

const byType = new Map<string, MenuEntry>(Object.entries(MENU))
// old saved questions name the derivation system in the type
byType.set('derivation-hurley', MENU.derivation)
byType.set('derivation-calgary', MENU.derivation)

export const isKnownProblemType = (type: string) => byType.has(type)

export const problemTypeLabel = (type: string) => byType.get(type)?.label || type

export const problemSectionLabel = (type = 'derivation') => (
  byType.get(type || 'derivation')?.section
    ?? type.replace(/-/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
)

export const blankProblem = (type: string) => ({
  type,
  description: '',
  attemptLimit: 3,
  questionSnapshot: {},
  ...structuredClone(byType.get(type)?.blank ?? {}),
})
