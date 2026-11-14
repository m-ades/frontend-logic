// every creatable question type in menu order with its labels and blank question
export const PROBLEM_TYPES = Object.freeze([
  { type: 'derivation', label: 'Derivation', section: 'Derivations', blank: { premises: [], conclusion: '' } },
  { type: 'truth-table', label: 'Truth table', section: 'Truth tables', blank: { truthTable: { kind: 'formula', statement: '', options: {} } } },
  { type: 'partial-truth-table', label: 'Partial truth table', section: 'Partial truth tables', blank: { partialTruthTable: { statement: '', row: [] } } },
  { type: 'single-row-truth-table', label: 'Single-row truth table', section: 'Single-row truth tables', blank: { singleRowTruthTable: { statement: '', interpretation: {}, prompt: '' } } },
  { type: 'indirect-truth-table', label: 'Indirect truth table', section: 'Indirect truth tables', blank: { indirectTruthTable: { prompt: '', argument: { premises: [], conclusion: '' }, questions: [{ prompt: '', choices: [''], answerIndex: 0 }] } } },
  { type: 'nonclassical-truth-table', label: 'Nonclassical truth table', section: 'Nonclassical truth tables', blank: { nonclassicalTruthTable: { prompt: '', argument: { premises: [], conclusion: '' }, questions: [{ prompt: '', choices: [''], answerIndex: 0 }], truthValueToggle: ['T', 'F', 'N'] } } },
  { type: 'symbolic-translation', label: 'Symbolic translation', section: 'Translation', blank: { translation: { prompt: '', symbolizationKey: [] }, answer: '' } },
  { type: 'multiple-choice', label: 'Multiple choice', section: 'Multiple choice', blank: { multipleChoice: { prompt: '', choices: ['', ''] }, answer: 0 } },
  { type: 'evaluate-truth', label: 'Evaluate truth', section: 'Evaluate truth', blank: { evaluateTruth: '', answer: false } },
  { type: 'combo-translation-truth-table', label: 'Translation and truth table', section: 'Translation and truth tables', blank: { comboTranslationTruthTable: { prompt: '' }, answer: '' } },
  { type: 'combo-translation-derivation', label: 'Translation and derivation', section: 'Translation and derivations', blank: { comboTranslationDerivation: { prompt: '' }, answer: '' } },
  { type: 'proof-argument-extraction', label: 'Proof argument extraction', section: 'Proof Argument Extraction', blank: { premises: [], lines: [''] } },
])

const byType = new Map(PROBLEM_TYPES.map((entry) => [entry.type, entry]))
// old saved questions name the derivation system in the type
byType.set('derivation-hurley', byType.get('derivation'))
byType.set('derivation-calgary', byType.get('derivation'))

export const isKnownProblemType = (type) => byType.has(type)

export const problemTypeLabel = (type) => byType.get(type)?.label || type

export const problemSectionLabel = (type = 'derivation') => (
  byType.get(type || 'derivation')?.section
    ?? type.replace(/-/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
)

export const blankProblem = (type) => ({
  type,
  description: '',
  attemptLimit: 3,
  questionSnapshot: {},
  ...structuredClone(byType.get(type)?.blank ?? {}),
})
