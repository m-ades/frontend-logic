import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Box,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Typography,
} from '@mui/material'
import getFormulaClass from '@logic-app/logic-engine/symbolic/formula.js'
import getSyntax from '@logic-app/logic-engine/symbolic/libsyntax.js'
import { evaluateWithTokens } from '@logic-app/logic-engine/symbolic/libsemantics.js'
import { getTokenSpeechLabel } from '../../ui/logic-engine/LogicSymbol.jsx'
import ProblemFrame from '../mui/frame/ProblemFrame.jsx'
import TruthTableFeedback from './TruthTableFeedback.jsx'
import TruthTableGrid from './TruthTableGrid.jsx'
import { buildAlignedTruthTableHeader, isAtomicTruthTableToken } from './truthTableUi.js'
import { useProblemChecker } from '../../../hooks/useProblemChecker.js'
import { rowsEqual } from '../../../utils/tablePerf.js'
import { useDraftSave } from '../../../hooks/useDraftSave.js'
import { getNotation } from '../../../lib/logicSystems.js'

const toSymbol = (value) => {
  if (value === true || value === 'T' || value === 't' || value === 1) return 'T'
  if (value === false || value === 'F' || value === 'f' || value === 0) return 'F'
  return ''
}

const CompoundChoice = ({ value, onChange, name, disabled }) => (
  <FormControl component="fieldset" variant="standard" sx={{ width: '100%' }}>
    <FormLabel component="legend">Truth value of compound statement</FormLabel>
    <RadioGroup value={value} onChange={onChange} name={name}>
      <FormControlLabel value="T" control={<Radio disabled={disabled} />} label="True" />
      <FormControlLabel value="F" control={<Radio disabled={disabled} />} label="False" />
    </RadioGroup>
  </FormControl>
)

export default function SingleRowTruthTable({ proof, savedState, onStateChange }) {
  const { logicSystem } = proof
  const problem = proof.singleRowTruthTable || {
    statement: proof.description || '',
    interpretation: {},
    prompt: proof.description || '',
  }
  const notation = getNotation(logicSystem)
  const syntax = useMemo(() => getSyntax(notation), [notation])
  const Formula = useMemo(() => getFormulaClass(notation), [notation])
  const statement = problem?.statement || problem?.prompt || ''
  const prompt = problem?.prompt && problem?.prompt !== statement ? problem.prompt : ''
  const interpretation = useMemo(() => problem?.interpretation ?? {}, [problem?.interpretation])
  const operatorSet = useMemo(() => new Set(Object.keys(syntax.operators)), [syntax])

  const evaluation = useMemo(() => {
    if (!statement) return null
    const wff = Formula.from(statement)
    return evaluateWithTokens(wff, interpretation, notation)
  }, [Formula, interpretation, notation, statement])

  const tokens = evaluation?.tokens || []
  const headerTokens = useMemo(
    () => buildAlignedTruthTableHeader(statement, syntax, tokens),
    [statement, syntax, tokens]
  )
  const expectedRow = (evaluation?.row || []).map(toSymbol)
  const expectedCompound = toSymbol(evaluation?.tv)
  const expectedAnswer = useMemo(() => ({
    row: evaluation?.row || [],
    tv: evaluation?.tv,
  }), [evaluation])

  const isAtomicToken = useCallback((token) => {
    return isAtomicTruthTableToken(token, operatorSet, syntax)
  }, [operatorSet, syntax])

  const configuredRow = useMemo(
    () => Array.isArray(problem?.row) ? problem.row.map(toSymbol) : null,
    [problem?.row]
  )
  const givenRow = useMemo(
    () => tokens.map((token, index) => (
      configuredRow
        ? (configuredRow[index] ?? '')
        : (isAtomicToken(token) ? toSymbol(interpretation?.[token]) : '')
    )),
    [configuredRow, interpretation, isAtomicToken, tokens]
  )
  const isGivenCell = useCallback(
    (index) => Boolean(givenRow[index]),
    [givenRow]
  )

  const initialRow = useMemo(
    () =>
      tokens.map((token, idx) => {
        if (isGivenCell(idx)) return givenRow[idx]
        if (savedState?.row?.[idx] !== undefined) {
          return toSymbol(savedState.row[idx])
        }
        return ''
      }),
    [givenRow, isGivenCell, savedState?.row, tokens]
  )
  const resetRow = useMemo(
    () => tokens.map((_, index) => givenRow[index] || ''),
    [givenRow, tokens]
  )

  const [rowInputs, setRowInputs] = useState(() => initialRow)
  const [compoundInput, setCompoundInput] = useState(
    savedState?.compound !== undefined ? toSymbol(savedState.compound) : ''
  )
  const [selectedColumns, setSelectedColumns] = useState([])
  const draft = useDraftSave(onStateChange)

  useEffect(() => {
    setRowInputs((prev) => (rowsEqual(prev, initialRow) ? prev : initialRow))
  }, [initialRow])

  useEffect(() => {
    setCompoundInput(
      savedState?.compound !== undefined ? toSymbol(savedState.compound) : ''
    )
  }, [savedState?.compound])

  const buildDraftState = useCallback((nextRow, nextCompound) => ({
    row: nextRow.map(toSymbol),
    compound: toSymbol(nextCompound),
  }), [])

  const checker = useProblemChecker({
    answer: expectedAnswer,
    question: problem,
    options: { partialCredit: Boolean(proof.partialCredit ?? problem?.partialCredit) },
    getAnswer: () => buildDraftState(rowInputs, compoundInput),
    reset: () => {
      setRowInputs(resetRow)
      setCompoundInput('')
      return buildDraftState(resetRow, '')
    },
    onStateChange: draft.now,
    hasSolution: expectedRow.length > 0,
  })
  const { isLocked } = checker

  const update = (nextRow, nextCompound) => {
    if (isLocked) return
    setRowInputs(nextRow)
    setCompoundInput(nextCompound)
    checker.dismiss()
    draft.later(buildDraftState(nextRow, nextCompound))
  }
  const handleCellChange = (index, value) => {
    if (isGivenCell(index)) return
    const next = [...rowInputs]
    next[index] = value
    update(next, compoundInput)
  }

  const toggleColumn = (_tableIndex, colIndex) => {
    setSelectedColumns((prev) => (
      prev.some((entry) => entry.tableIndex === 0 && entry.colIndex === colIndex)
        ? prev.filter((entry) => !(entry.tableIndex === 0 && entry.colIndex === colIndex))
        : [...prev, { tableIndex: 0, colIndex }]
    ))
  }
  const columns = useMemo(
    () => (headerTokens.length > 0 ? headerTokens : tokens).map((token) => ({ token, ariaLabel: getTokenSpeechLabel(token) })),
    [headerTokens, tokens]
  )
  const gridTables = useMemo(
    () => [{ tokens, headerTokens: columns.map((column) => column.token), rows: [expectedRow] }],
    [columns, expectedRow, tokens]
  )
  const gridInputs = useMemo(() => [[rowInputs]], [rowInputs])

  const renderTableSet = (tableInputsToRender, readOnlyTable) => (
    <TruthTableGrid
      tables={gridTables}
      tableInputs={tableInputsToRender}
      combined={false}
      readOnly={readOnlyTable}
      isCellReadOnly={({ colIndex }) => isGivenCell(colIndex)}
      allowRowSelection={false}
      selectedColumns={selectedColumns}
      onToggleColumn={toggleColumn}
      onCellChange={(_, __, colIndex, value) => handleCellChange(colIndex, value)}
    />
  )

  if (!statement) {
    return <Typography color="error">Invalid problem</Typography>
  }

  const tableFilled = rowInputs.length > 0 &&
    !rowInputs.some((cell, idx) => cell === '' && !isGivenCell(idx))
  const isTableCurrentlyCorrect = tableFilled &&
    rowInputs.length === expectedRow.length &&
    rowInputs.every((cell, idx) => cell === expectedRow[idx])

  return (
    <ProblemFrame
      checker={checker}
      prompt={prompt}
      expandForContent
      solution={
        <Box sx={{ display: 'grid', gap: 2 }}>
          {renderTableSet([[expectedRow]], true)}
          <CompoundChoice value={expectedCompound} name={`single-row-truth-value-answer-${proof.questionId ?? 'local'}`} disabled />
        </Box>
      }
    >
      <Box sx={{ width: '100%' }}>
        {renderTableSet(gridInputs, false)}
        <TruthTableFeedback
          state={tableFilled ? (isTableCurrentlyCorrect ? 'complete' : 'incorrect') : 'incomplete'}
        />
      </Box>
      <Box sx={{ mt: 2 }}>
        <CompoundChoice
          value={compoundInput}
          onChange={(event) => update(rowInputs, event.target.value || '')}
          name={`single-row-truth-value-${proof.questionId ?? 'local'}`}
          disabled={isLocked}
        />
      </Box>
    </ProblemFrame>
  )
}
