import {
  DEFAULT_LOGIC_SYSTEM,
  LEGACY_LOGIC_SYSTEM,
  normalizeLogicSystem,
} from './logicSystems.js'

import { getCompositeSubquestions, getStandaloneAnswerKey, isMultiSelectSubquestion } from '@logic-app/logic-engine/multiple-choice-utils.js'
import { getQuestionType, parseQuestion } from '@logic-app/logic-engine/question.js'
import type {
  AnswerKey,
  Argument,
  ChoiceAnswer,
  ChoiceFields,
  ChoiceTableQuestion,
  ExpectedArgument,
  QuestionOptions,
  Ruleset,
  StoredQuestion,
  Subquestion,
  SymbolizationEntry,
  TruthTable,
  TruthValue,
} from '@logic-app/logic-engine/question.js'

export type Id = number | string

interface QuestionRow {
  id?: Id
  assignment_question_id?: Id
  assignmentQuestionId?: Id
  order_index?: number
  orderIndex?: number
  attempt_limit?: number | null
  question_snapshot?: StoredQuestion | null
}

interface ProofBase {
  id: string
  questionId: Id | null
  assignmentId: Id | null
  description: string
  solution?: unknown
  attemptLimit: number
  // the worksheet adds this once it has loaded the submissions
  attemptCount?: number
  legend: string
  partialCredit: boolean
  logicSystem: string
  questionSnapshot: StoredQuestion
  orderIndex?: number
}

interface DerivationProof extends ProofBase {
  type: 'derivation'
  premises: string[]
  conclusion: string
  ruleset: Ruleset
  options: QuestionOptions
}

interface ProofArgumentExtractionProof extends ProofBase {
  type: 'proof-argument-extraction'
  premises: string[]
  lines: string[]
  conclusion: string
  ruleset: Ruleset
  options: QuestionOptions
}

interface TruthTableProof extends ProofBase {
  type: 'truth-table'
  options: QuestionOptions
  truthTable: TruthTable & { kind: string; statement: string; options: QuestionOptions }
}

interface SymbolicTranslationProof extends ProofBase {
  type: 'symbolic-translation'
  translation: {
    legend: string
    prompt: string
    sentence: string
    // older questions keep the whole key in one string
    symbolizationKey: SymbolizationEntry[] | string
    options: QuestionOptions
  }
  answer?: unknown
}

interface MultipleChoiceProof extends ProofBase {
  type: 'multiple-choice'
  multipleChoice: ChoiceFields & { subquestions: Subquestion[]; multiSelect: boolean }
  answer: AnswerKey['answer']
}

interface ChoiceTable {
  prompt: string
  argument: Argument
  questions: Subquestion[]
  subquestions: Subquestion[]
  choices: string[]
  sandbox: unknown
}

type ChoiceTableAnswer = AnswerKey['answer'] | AnswerKey['answer'][]

interface IndirectTruthTableProof extends ProofBase {
  type: 'indirect-truth-table'
  answer: ChoiceTableAnswer
  indirectTruthTable: ChoiceTable
}

interface NonclassicalTruthTableProof extends ProofBase {
  type: 'nonclassical-truth-table'
  answer: ChoiceTableAnswer
  nonclassicalTruthTable: ChoiceTable & { truthValueToggle?: string[] }
}

interface EvaluateTruthProof extends ProofBase {
  type: 'evaluate-truth'
  evaluateTruth: string
  answer?: boolean
}

interface SingleRowTruthTableProof extends ProofBase {
  type: 'single-row-truth-table'
  singleRowTruthTable: {
    statement: string
    interpretation: Record<string, boolean>
    row?: TruthValue[]
    prompt: string
  }
}

interface PartialTruthTableProof extends ProofBase {
  type: 'partial-truth-table'
  partialTruthTable: StoredQuestion
}

interface ComboTruthTableProof extends ProofBase {
  type: 'combo-translation-truth-table'
  answer?: string | ExpectedArgument
  options: QuestionOptions
  comboTranslationTruthTable: StoredQuestion
}

interface ComboDerivationProof extends ProofBase {
  type: 'combo-translation-derivation'
  answer?: string | ExpectedArgument
  options: QuestionOptions
  comboTranslationDerivation: StoredQuestion
}

interface UnsupportedProof extends ProofBase {
  type: 'unsupported'
  storedType: string
}

// what the problem components receive
export type ProblemProof =
  | DerivationProof
  | ProofArgumentExtractionProof
  | TruthTableProof
  | SymbolicTranslationProof
  | MultipleChoiceProof
  | IndirectTruthTableProof
  | NonclassicalTruthTableProof
  | EvaluateTruthProof
  | SingleRowTruthTableProof
  | PartialTruthTableProof
  | ComboTruthTableProof
  | ComboDerivationProof
  | UnsupportedProof

export type ProblemType = Exclude<ProblemProof['type'], 'unsupported'>

export const logicSystemForQuestionType = (type: string, fallback = DEFAULT_LOGIC_SYSTEM): string => {
  if (type === 'derivation-hurley') return LEGACY_LOGIC_SYSTEM
  if (type === 'derivation-calgary') return DEFAULT_LOGIC_SYSTEM
  return normalizeLogicSystem(fallback, DEFAULT_LOGIC_SYSTEM)
}

function readChoiceTable(question: ChoiceTableQuestion): { table: ChoiceTable; answer: ChoiceTableAnswer } {
  const { choices, answer, answerIndex, answerIndices } = question
  const storedQuestions = question.questions || question.subquestions
  const questions = Array.isArray(storedQuestions) && storedQuestions.length > 0
    ? storedQuestions
    : (choices.length > 0
      ? [{
          prompt: question.choicePrompt,
          choices,
          answerIndex: (answerIndex ?? answer ?? (Array.isArray(answerIndices) ? answerIndices[0] : undefined)) as ChoiceAnswer,
        }]
      : [])
  return {
    table: {
      prompt: question.prompt,
      argument: question.argument,
      questions,
      subquestions: questions,
      choices,
      sandbox: question.sandbox || {},
    },
    answer: questions.length
      ? questions.map((subq: Subquestion) => isMultiSelectSubquestion(subq)
        ? subq.answerIndices
        : subq.answerIndex ?? subq.answer ?? subq.correctIndex)
      : (answerIndex ?? answer ?? answerIndices),
  }
}

export const mapQuestionToProof = (
  row: QuestionRow | null | undefined,
  assignment: { id?: Id },
  index?: number,
  logicSystem = DEFAULT_LOGIC_SYSTEM
): ProblemProof => {
  const snapshot: StoredQuestion = row?.question_snapshot || {}
  const question = parseQuestion(snapshot)
  const type = getQuestionType(snapshot)
  const questionId = row?.id ?? row?.assignment_question_id ?? row?.assignmentQuestionId ?? null
  const proofBase: ProofBase = {
    id: `${assignment.id}-${questionId ?? index}`,
    questionId,
    assignmentId: assignment.id ?? null,
    description: question.description || 'Solve.',
    solution: question.solution,
    attemptLimit: row?.attempt_limit ?? 3,
    legend: question.legend,
    partialCredit: question.partialCredit,
    logicSystem: logicSystemForQuestionType(type, logicSystem),
    questionSnapshot: snapshot,
    orderIndex: row?.order_index ?? row?.orderIndex ?? index,
  }

  switch (question.type) {
    case 'proof-argument-extraction':
      return {
        ...proofBase,
        type: question.type,
        premises: question.prems,
        lines: question.lines,
        conclusion: question.lines.at(-1) || '',
        ruleset: question.ruleset || {},
        options: question.options,
      }
    case 'derivation':
    case 'derivation-hurley':
    case 'derivation-calgary':
      return {
        ...proofBase,
        type: 'derivation',
        premises: question.premises,
        conclusion: question.conclusion,
        ruleset: question.ruleset || question.ruleSet || {},
        options: question.options,
      }
    case 'formula-truth-table':
    case 'equivalence-truth-table':
    case 'argument-truth-table':
    case 'unsupported':
      if (type !== 'truth-table') return { ...proofBase, type: 'unsupported', storedType: type }
      // falls through since a truth table of an unknown kind still opens as a table
    case 'truth-table': {
      const truthTable = snapshot.truthTable || snapshot.truth_table || {}
      const options = snapshot.options || snapshot.truthTable?.options || snapshot.truth_table?.options || {}
      const hasClassification = options.question === true || options.question === 'true'
      return {
        ...proofBase,
        partialCredit: question.partialCredit || hasClassification,
        type: 'truth-table',
        options,
        truthTable: {
          ...truthTable,
          kind: truthTable.kind || snapshot.truth_table?.kind || 'formula',
          statement: truthTable.statement ?? snapshot.statement ?? snapshot.formula ?? '',
          options,
        },
      }
    }
    case 'symbolic-translation':
      return {
        ...proofBase,
        type: question.type,
        translation: {
          legend: snapshot.legend || '',
          prompt: question.prompt,
          sentence: question.sentence,
          symbolizationKey: snapshot.symbolizationKey || snapshot.symbolization_key || [],
          options: question.options,
        },
        answer: snapshot.answer,
      }
    case 'multiple-choice': {
      const multipleChoice: ChoiceFields = question.multipleChoice
        || { prompt: question.prompt, choices: question.choices }
      const nestedSubquestions = getCompositeSubquestions(multipleChoice)
      const subquestions = nestedSubquestions.length ? nestedSubquestions : getCompositeSubquestions(question)
      return {
        ...proofBase,
        type: question.type,
        multipleChoice: {
          ...multipleChoice,
          subquestions,
          multiSelect: multipleChoice.multiSelect ?? question.multiSelect ?? false,
        },
        answer: subquestions.length ? null : getStandaloneAnswerKey(question),
      }
    }
    case 'indirect-truth-table': {
      const { table, answer } = readChoiceTable(question)
      return { ...proofBase, type: question.type, answer, indirectTruthTable: table }
    }
    case 'nonclassical-truth-table': {
      const { table, answer } = readChoiceTable(question)
      return {
        ...proofBase,
        type: question.type,
        answer,
        nonclassicalTruthTable: { ...table, truthValueToggle: question.truthValueToggle },
      }
    }
    case 'evaluate-truth':
      return {
        ...proofBase,
        type: question.type,
        // shows statement first even though grading reads evaluateTruth first
        evaluateTruth: snapshot.statement || snapshot.evaluateTruth || question.prompt,
        answer: question.answer,
      }
    case 'single-row-truth-table':
      return {
        ...proofBase,
        type: question.type,
        singleRowTruthTable: {
          statement: question.statement || question.prompt,
          interpretation: question.interpretation,
          row: Array.isArray(question.row) ? question.row : undefined,
          prompt: question.prompt || snapshot.description || '',
        },
      }
    case 'partial-truth-table':
      return { ...proofBase, type: question.type, partialTruthTable: snapshot }
    case 'combo-translation-truth-table':
      return {
        ...proofBase,
        description: '',
        type: question.type,
        answer: question.answer,
        options: question.options,
        comboTranslationTruthTable: snapshot,
      }
    case 'combo-translation-derivation':
      return {
        ...proofBase,
        description: '',
        type: question.type,
        answer: question.answer,
        options: question.options,
        comboTranslationDerivation: snapshot,
      }
  }
}
