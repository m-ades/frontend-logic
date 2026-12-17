import { parseQuestion } from '@logic-app/logic-engine/question.js'
import type { StoredQuestion } from '@logic-app/logic-engine/question.js'
import { DEFAULT_LOGIC_SYSTEM } from '../../../lib/logicSystems.js'
import {
  validateArgumentInput,
  validateArgumentLineInput,
  validateFormulaInput,
  validateFormulaInputs,
  validateTranslationAnswerInput,
} from './formulaHelpers.js'

export function validateQuestionSnapshotFormulas(snapshot: StoredQuestion, logicSystem = DEFAULT_LOGIC_SYSTEM): string {
  const question = parseQuestion(snapshot)
  switch (question.type) {
    case 'truth-table': {
      const { kind, truthTable } = question
      if (kind === 'equivalence') {
        const statements = Array.isArray(truthTable.statements)
          ? truthTable.statements
          : [truthTable.left, truthTable.right]
        return validateFormulaInputs(statements, logicSystem, 'Statement')
      }
      if (kind === 'argument') {
        return validateFormulaInputs(truthTable.lefts, logicSystem, 'Premise')
          || validateFormulaInput(truthTable.right, logicSystem, 'Conclusion')
      }
      return validateFormulaInput(truthTable.statement ?? truthTable.formula, logicSystem, 'Statement')
    }
    case 'indirect-truth-table':
    case 'nonclassical-truth-table':
      return validateArgumentInput(question.argument, logicSystem)
    case 'derivation':
    case 'derivation-hurley':
    case 'derivation-calgary':
      return validateFormulaInputs(question.prems ?? question.premises, logicSystem, 'Premise')
        || validateFormulaInput(question.conc ?? question.conclusion, logicSystem, 'Conclusion')
    /*
    the next four check the field the editor just wrote
    the parsed question can hold an older name's value instead
    */
    case 'evaluate-truth':
      return validateFormulaInput(snapshot.statement ?? snapshot.prompt, logicSystem, 'Statement')
    case 'symbolic-translation':
      return validateTranslationAnswerInput(snapshot.answer, logicSystem)
    case 'single-row-truth-table':
    case 'partial-truth-table':
      return validateFormulaInput(snapshot.statement ?? snapshot.formula, logicSystem, 'Statement')
    case 'combo-translation-truth-table':
    case 'combo-translation-derivation': {
      const { answer } = question
      if (typeof answer === 'string') return validateArgumentLineInput(answer, logicSystem)
      if (Array.isArray(answer?.premises) || answer?.conclusion !== undefined) {
        return validateArgumentInput(answer, logicSystem, 'Expected argument')
      }
      if (Array.isArray(answer?.translations)) {
        return validateFormulaInputs(answer.translations, logicSystem, 'Expected translation')
      }
      return validateArgumentLineInput(answer?.argumentLine ?? answer?.argument, logicSystem)
    }
    case 'proof-argument-extraction':
      return validateFormulaInputs(question.prems, logicSystem, 'Premise')
        || validateFormulaInputs(question.lines, logicSystem, 'Proof line')
    case 'multiple-choice':
    case 'formula-truth-table':
    case 'equivalence-truth-table':
    case 'argument-truth-table':
    case 'unsupported':
      return ''
  }
}
