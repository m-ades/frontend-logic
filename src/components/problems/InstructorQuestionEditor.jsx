import * as React from 'react'
import {
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  Typography,
} from '@mui/material'
import { fetchJson } from '../../utils/api.js'
import {
  DEFAULT_LOGIC_SYSTEM,
  normalizeLogicSystem,
} from '../../lib/logicSystems.js'
import {
  getAssumptionRuleRequirements,
  getJustificationRule,
  parseAssumptionScopes,
} from '@logic-app/logic-engine/proofArgumentExtractionScopes.js'
import { findEmptyProofLine } from '@logic-app/logic-engine/proofArgumentExtractionJustifications.js'
import { isKnownProblemType, problemTypeLabel } from '../../lib/problemTypes.js'
import { getSingleSelectAnswerIndex } from '@logic-app/logic-engine/multiple-choice-utils.js'
import { findQuestionWithoutAnswer } from './instructor-question-editor/choiceAnswers.js'
import { deepMerge } from './instructor-question-editor/snapshotUtils.js'
import { validateQuestionSnapshotFormulas } from './instructor-question-editor/snapshotValidation.js'
import { validateDerivationRuleset } from './instructor-question-editor/ruleHelpers.js'
import { AttemptLimitField } from './instructor-question-editor/AttemptLimitField.jsx'
import { McEditorForm, buildMcSnapshot, getMcAnswerError } from './instructor-question-editor/McEditor.jsx'
import { TruthTableEditorForm, buildTruthTableSnapshot } from './instructor-question-editor/TruthTableEditor.jsx'
import { IndirectTruthTableEditorForm, buildIndirectTruthTableSnapshot } from './instructor-question-editor/IndirectTruthTableEditor.jsx'
import { NonClassicalTruthTableEditorForm, buildNonClassicalTruthTableSnapshot } from './instructor-question-editor/NonClassicalTruthTableEditor.jsx'
import { DerivationEditorForm, buildDerivationSnapshot } from './instructor-question-editor/DerivationEditor.jsx'
import { ProofArgumentExtractionEditorForm, buildProofArgumentExtractionSnapshot } from './instructor-question-editor/ProofArgumentExtractionEditor.jsx'
import { EvaluateTruthEditorForm, buildEvaluateTruthSnapshot } from './instructor-question-editor/EvaluateTruthEditor.jsx'
import { SymbolicTranslationEditorForm, buildSymbolicTranslationSnapshot } from './instructor-question-editor/SymbolicTranslationEditor.jsx'
import { SingleRowTruthTableEditorForm, buildSingleRowTruthTableSnapshot } from './instructor-question-editor/SingleRowTruthTableEditor.jsx'
import { PartialTruthTableEditorForm, buildPartialTruthTableSnapshot } from './instructor-question-editor/PartialTruthTableEditor.jsx'
import { ComboPromptEditorForm, ComboTruthTableEditorForm, buildComboSnapshot } from './instructor-question-editor/ComboEditors.jsx'

// copies the first value that is an array so edits never touch the loaded question
const firstArray = (...values) => [...(values.find(Array.isArray) ?? [])]
const copyQuestions = (source) => firstArray(source.questions, source.subquestions).map((question) => ({ ...question }))

const choiceTableValue = (proof, source = {}) => ({
  prompt: source.prompt ?? proof.description ?? '',
  argument: source.argument ? { ...source.argument } : {},
  questions: copyQuestions(source),
  partialCredit: Boolean(proof.partialCredit),
})

const comboValue = (proof, snap) => {
  const answer = proof.answer ?? snap.answer
  return {
    prompt: snap.prompt ?? proof.description ?? '',
    argumentLine: typeof answer === 'string' ? answer : answer?.argumentLine ?? answer?.argument ?? '',
  }
}

const missingChoiceAnswer = (snapshot) => {
  const missing = findQuestionWithoutAnswer(snapshot.questions)
  return missing === -1 ? '' : `Select a correct answer for question ${missing + 1}`
}

const derivationError = (snapshot, value, built, logicSystem) => (
  validateDerivationRuleset(value.ruleset ?? built.ruleset, logicSystem)
  // zero premises is a theorem but a blank premise row is unfinished
  || (firstArray(snapshot.prems).some((formula) => !String(formula || '').trim()) ? 'Complete or remove each blank premise' : '')
)

const derivationEditor = {
  Form: DerivationEditorForm,
  build: buildDerivationSnapshot,
  editValue: (proof) => ({
    prompt: proof.description ?? '',
    premises: firstArray(proof.premises, proof.prems),
    conclusion: proof.conclusion ?? proof.conc ?? '',
    ruleset: { ...(proof.ruleset && typeof proof.ruleset === 'object' ? proof.ruleset : {}) },
  }),
  check: derivationError,
}

/*
each question type supplies its form, the values it opens with, the snapshot it saves
and any checks beyond formula validation, check may finish the merged snapshot in place
*/
const EDITORS = {
  'multiple-choice': {
    Form: McEditorForm,
    build: buildMcSnapshot,
    editValue: (proof) => {
      const mc = proof.multipleChoice || {}
      const snapshot = proof.questionSnapshot || {}
      const answerIndices = firstArray(mc.answerIndices, snapshot.answerIndices, proof.answer)
      return {
        prompt: mc.prompt ?? proof.description ?? '',
        choices: firstArray(mc.choices),
        ...(answerIndices.length > 1 && { answerIndices }),
        answerIndex: Array.isArray(proof.answer) ? proof.answer[0] ?? 0 : proof.answer ?? 0,
        ...(Array.isArray(mc.subquestions) && mc.subquestions.length > 0 && {
          subquestions: mc.subquestions.map((subq) => ({
            ...(subq && typeof subq === 'object' ? subq : {}),
            prompt: subq?.prompt ?? '',
            choices: firstArray(subq?.choices),
            answerIndex: getSingleSelectAnswerIndex(subq),
          })),
        }),
      }
    },
    check: (snapshot, value, built) => getMcAnswerError(built),
  },
  'symbolic-translation': {
    Form: SymbolicTranslationEditorForm,
    build: buildSymbolicTranslationSnapshot,
    editValue: (proof) => {
      const tr = proof.translation || {}
      return {
        prompt: proof.description ?? tr.prompt ?? '',
        sentence: tr.sentence ?? '',
        symbolizationKey: firstArray(tr.symbolizationKey),
        answer: tr.answer ?? proof.answer ?? '',
      }
    },
  },
  'truth-table': {
    Form: TruthTableEditorForm,
    build: buildTruthTableSnapshot,
    editValue: (proof) => {
      const tt = proof.truthTable || {}
      const opts = proof.questionSnapshot?.truthTable?.options ?? proof.questionSnapshot?.truth_table?.options ?? tt.options ?? proof.options ?? {}
      const kind = tt.kind ?? 'formula'
      const statements = Array.isArray(tt.statements) ? [...tt.statements] : [tt.left ?? '', tt.right ?? '']
      while (statements.length < 2) statements.push('')
      return {
        prompt: tt.prompt ?? proof.description ?? '',
        kind,
        statement: tt.statement ?? tt.formula ?? '',
        right: tt.right ?? '',
        lefts: firstArray(tt.lefts),
        ...(kind === 'equivalence' && { statements }),
        partialCredit: opts.partialCredit ?? opts.partialcredit ?? opts.partial_credit ?? Boolean(proof.partialCredit),
        classificationQuestion: opts.question ?? false,
        mainOperatorHighlight: opts.highlightMainOperator ?? false,
        witnessRowHighlight: opts.highlightWitnessRow ?? false,
      }
    },
  },
  'indirect-truth-table': {
    Form: IndirectTruthTableEditorForm,
    build: buildIndirectTruthTableSnapshot,
    editValue: (proof) => choiceTableValue(proof, proof.indirectTruthTable),
    check: missingChoiceAnswer,
  },
  'nonclassical-truth-table': {
    Form: NonClassicalTruthTableEditorForm,
    build: buildNonClassicalTruthTableSnapshot,
    editValue: (proof) => ({
      ...choiceTableValue(proof, proof.nonclassicalTruthTable),
      truthValueToggle: firstArray(proof.nonclassicalTruthTable?.truthValueToggle, ['T', 'F', 'N']),
    }),
    check: missingChoiceAnswer,
  },
  derivation: derivationEditor,
  'derivation-hurley': derivationEditor,
  'derivation-calgary': derivationEditor,
  'evaluate-truth': {
    Form: EvaluateTruthEditorForm,
    build: buildEvaluateTruthSnapshot,
    editValue: (proof) => ({ statement: proof.evaluateTruth ?? proof.description ?? '', answer: proof.answer ?? false }),
  },
  'single-row-truth-table': {
    Form: SingleRowTruthTableEditorForm,
    build: buildSingleRowTruthTableSnapshot,
    editValue: (proof) => {
      const sr = proof.singleRowTruthTable || {}
      return {
        statement: sr.statement ?? sr.formula ?? proof.description ?? '',
        prompt: sr.prompt ?? proof.description ?? '',
        interpretation: typeof sr.interpretation === 'object' && sr.interpretation !== null ? { ...sr.interpretation } : {},
        row: Array.isArray(sr.row) ? [...sr.row] : undefined,
        partialCredit: proof.questionSnapshot?.partialCredit ?? Boolean(proof.partialCredit),
      }
    },
    check: (snapshot) => {
      delete snapshot.singleRowTruthTable
    },
  },
  'partial-truth-table': {
    Form: PartialTruthTableEditorForm,
    build: buildPartialTruthTableSnapshot,
    editValue: (proof) => {
      const pt = proof.partialTruthTable || {}
      return {
        statement: pt.statement ?? pt.formula ?? proof.description ?? '',
        prompt: pt.prompt ?? proof.description ?? '',
        row: firstArray(pt.row),
      }
    },
  },
  'combo-translation-truth-table': {
    Form: ComboTruthTableEditorForm,
    build: (proof, value, existing, logicSystem) => buildComboSnapshot(proof, value, existing, 'comboTranslationTruthTable', logicSystem),
    editValue: (proof) => comboValue(proof, proof.comboTranslationTruthTable || proof.snapshot || {}),
  },
  'combo-translation-derivation': {
    Form: ComboPromptEditorForm,
    build: (proof, value, existing, logicSystem) => buildComboSnapshot(proof, value, existing, 'comboTranslationDerivation', logicSystem),
    editValue: (proof) => comboValue(proof, proof.comboTranslationDerivation || proof.snapshot || {}),
  },
  'proof-argument-extraction': {
    Form: ProofArgumentExtractionEditorForm,
    build: buildProofArgumentExtractionSnapshot,
    editValue: (proof) => {
      const snap = proof.questionSnapshot || proof.snapshot || {}
      return {
        prompt: snap.prompt ?? proof.description ?? '',
        premises: firstArray(proof.premises, snap.prems),
        lines: firstArray(proof.lines, snap.lines),
        justifications: firstArray(proof.justifications, snap.justifications),
        assumptionScopes: firstArray(proof.assumptionScopes ?? snap.assumptionScopes).map((scope) => ({ ...scope })),
      }
    },
    check: (snapshot, value, built, logicSystem) => {
      const premiseError = derivationError(snapshot, value, built, logicSystem)
      if (premiseError) return premiseError
      const lines = firstArray(snapshot.lines)
      if (lines.length === 0) return 'Add at least one proof line'
      // any formula, the conclusion included, may be left for students but never a whole line
      const emptyLine = findEmptyProofLine(lines, snapshot.justifications ?? [])
      if (emptyLine >= 0) return `Give line ${emptyLine + 1} a formula or a provided justification`
      const { scopes, error } = parseAssumptionScopes(snapshot.assumptionScopes, lines.length, logicSystem)
      if (error) return error
      const suppliedRules = (snapshot.justifications ?? []).map(getJustificationRule)
      const badRequirement = getAssumptionRuleRequirements(scopes, logicSystem)
        .find(({ line, rules }) => line >= lines.length || (suppliedRules[line] && !rules.includes(suppliedRules[line])))
      if (badRequirement) {
        return `Each assumption scope must ${badRequirement.kind === 'opening' ? 'begin with' : 'be followed by'} ${badRequirement.rules.join(' or ')}`
      }
      // the update api deep merges snapshots so [] is the explicit clear value
      snapshot.assumptionScopes = scopes
      return ''
    },
  },
}

const withoutAttemptLimit = ({ attemptLimit: _, ...rest } = {}) => rest

const InstructorQuestionEditor = React.forwardRef(function InstructorQuestionEditor(
  { proof, onSaved, onCreated, assignmentId, orderIndex, mode = 'edit', logicSystem },
  ref
) {
  const [open, setOpen] = React.useState(false)
  const [editValue, setEditValue] = React.useState({})
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')
  const initialEditValueRef = React.useRef(null)

  const editor = isKnownProblemType(proof?.type) ? EDITORS[proof.type] : null
  const questionId = proof?.questionId
  const questionAssignmentId = assignmentId ?? proof?.assignmentId
  const isCreate = mode === 'create'
  const canDelete = !isCreate && questionId != null && questionAssignmentId != null
  const activeLogicSystem = proof?.type === 'derivation-hurley'
    ? 'hurley'
    : normalizeLogicSystem(logicSystem ?? proof?.logicSystem, DEFAULT_LOGIC_SYSTEM)

  React.useImperativeHandle(ref, () => ({
    open: () => {
      const value = { attemptLimit: proof?.attemptLimit ?? 3, ...editor?.editValue(proof) }
      setEditValue(value)
      initialEditValueRef.current = JSON.parse(JSON.stringify(value))
      setError('')
      setOpen(true)
    },
  }))

  const save = async () => {
    if (!isCreate && !questionId) return
    const existingSnapshot = proof?.questionSnapshot ?? {}
    const existing = typeof existingSnapshot === 'object' && existingSnapshot !== null ? existingSnapshot : {}
    const built = editor.build(proof, editValue, existing, activeLogicSystem)
    const snapshot = deepMerge(existing, built)
    const typeError = editor.check?.(snapshot, editValue, built, activeLogicSystem)
    if (typeError) return setError(typeError)
    const formulaError = validateQuestionSnapshotFormulas(snapshot, activeLogicSystem)
    if (formulaError) return setError(`Invalid formula: ${formulaError}`)
    const attemptLimit = editValue.attemptLimit

    if (isCreate) {
      if (!questionAssignmentId) return setError('Assignment id required')
      const created = await fetchJson('/api/assignment-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignment_id: questionAssignmentId,
          order_index: Number.isFinite(Number(orderIndex)) ? Number(orderIndex) : 0,
          points_value: 100,
          attempt_limit: Number.isFinite(Number(attemptLimit)) ? Number(attemptLimit) : 3,
          question_snapshot: snapshot,
        }),
      })
      setOpen(false)
      onCreated?.(created)
      return
    }

    const formChanged = initialEditValueRef.current != null
      && JSON.stringify(withoutAttemptLimit(editValue)) !== JSON.stringify(withoutAttemptLimit(initialEditValueRef.current))
    const body = {}
    if (attemptLimit !== undefined && Number.isFinite(Number(attemptLimit))) body.attempt_limit = Number(attemptLimit)
    if (formChanged) body.question_snapshot = snapshot
    if (Object.keys(body).length === 0) return
    await fetchJson(`/api/assignment-questions/${questionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    setOpen(false)
    onSaved?.(questionId)
  }

  const remove = async () => {
    if (!window.confirm('Delete this question? This cannot be undone.')) return
    if (questionAssignmentId == null) throw new Error('Assignment id required')
    await fetchJson('/api/assignment-questions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignment_id: questionAssignmentId, ids: [questionId] }),
    })
    setOpen(false)
    onSaved?.(questionId)
  }

  // saving and deleting share the busy flag and error line
  const run = (action, failure) => async () => {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err?.message || failure)
    } finally {
      setSaving(false)
    }
  }

  if (!editor) return null

  return (
    <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {isCreate ? 'Create question' : 'Edit question'}
        <Chip label={problemTypeLabel(proof.type)} size="small" variant="outlined" />
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          {error && <Typography color="error">{error}</Typography>}
          <AttemptLimitField
            value={editValue.attemptLimit ?? proof?.attemptLimit ?? 3}
            onChange={(v) => setEditValue((prev) => ({ ...prev, attemptLimit: v }))}
          />
          <editor.Form proof={proof} value={editValue} onChange={setEditValue} logicSystem={activeLogicSystem} />
        </Stack>
      </DialogContent>
      <DialogActions>
        {canDelete && (
          <Button color="error" onClick={run(remove, 'Failed to delete')} disabled={saving} sx={{ mr: 'auto' }}>
            Delete
          </Button>
        )}
        <Button onClick={() => setOpen(false)}>Cancel</Button>
        <Button variant="contained" onClick={run(save, 'Failed to save')} disabled={saving}>
          {saving ? 'Saving…' : isCreate ? 'Create' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  )
})

export default InstructorQuestionEditor
