import { useMemo, useState, useEffect, useCallback, useId } from 'react'
import getFormulaClass from '@logic-app/logic-engine/symbolic/formula.js'
import getSyntax from '@logic-app/logic-engine/symbolic/libsyntax.js'
import { multiTables } from '@logic-app/logic-engine/symbolic/libsemantics.js'
import {
  Box,
  Stack,
  Typography,
  Button,
} from '@mui/material'
import ProblemFrame, { sectionLabelSx } from '../mui/frame/ProblemFrame.jsx'
import TruthTableGrid from './TruthTableGrid.jsx'
import { SubquestionChoiceList } from '../mui/choice/ChoiceGroup.jsx'
import { getSubquestionChoices, isMultiSelectSubquestion, normalizeSubquestionSelection } from '@logic-app/logic-engine/multiple-choice-utils.js'
import { useProblemChecker } from '../../../hooks/useProblemChecker.js'
import { useProblem } from '../ProblemContext.jsx'
import PromptText from '../../ui/PromptText.jsx'
import { rowsEqual, matrixEqual } from '../../../utils/tablePerf.js'
import { useDraftSave } from '../../../hooks/useDraftSave.js'
import { getNotation } from '../../../lib/logicSystems.js'
import { formatTruthTableStatements, SELECTOR_LANE_WIDTH, tokenizeTruthTableHeader } from './truthTableUi.js'
import { logicStatementsToTex } from '../../../lib/logicTex.js'
import MathJaxFormula from '../../ui/MathJaxFormula.jsx'

const LETTER_RANGE = 'A-Za-zΑ-Ωα-ω'

// nonclassical tables keep each sentence letter with its connective
const tokenizeNonclassical = (statement) => {
  if (!statement) return []
  const normalized = statement
    .replace(/\s/g, '')
    .replaceAll('↔︎', '↔')
    .replace(new RegExp(`([${LETTER_RANGE})\\]\\}])v([${LETTER_RANGE}\\(\\[\\{])`, 'g'), '$1V$2')
  const matches = Array.from(normalized.matchAll(new RegExp(`[(\\[{]*[${LETTER_RANGE}~&V→↔][)\\]}]*`, 'g'))).map((match) => match[0])
  return matches.length ? matches : [statement]
}

const tokenizeClassical = (statement, syntax, Formula, notation) => {
  if (!statement) return []
  const tokens = tokenizeTruthTableHeader(statement, syntax)
  if (tokens.length) return tokens
  try {
    return multiTables([Formula.from(statement)], notation)?.tables?.[0]?.tokens ?? []
  } catch {
    return []
  }
}

// normalize truth value cycle
const normalizeToggleValues = (raw, base) => {
  if (!Array.isArray(raw)) return base
  const cleaned = raw
    .map((v) => String(v || '').trim().toUpperCase())
    .filter(Boolean)
  return cleaned.length ? cleaned : base
}

// map any input to display token
const toSymbol = (value) => {
  if (value === true || value === 'T' || value === 't' || value === 1) return 'T'
  if (value === false || value === 'F' || value === 'f' || value === 0) return 'F'
  if (value == null) return ''
  return String(value).trim().toUpperCase()
}

// flatten premises and conclusion for display
const getArgumentLabels = (argument) => {
  const premises = Array.isArray(argument?.premises) ? argument.premises : []
  const conclusion = argument?.conclusion ? [argument.conclusion] : []
  return [...premises, ...conclusion]
}

// decide argument layout mode
const isStackedLayout = (layout) => {
  if (!layout) return true
  return ['stacked', 'argument-block', 'vertical', 'column', 'premises-first'].includes(layout)
}

// indirect and nonclassical tables share this sandbox with graded choices below it
export default function SandboxTruthTable({ proof, savedState, onStateChange }) {
  const { isAssignmentLocked = false } = useProblem()
  const { logicSystem, type: problemType } = proof
  const isNonclassical = problemType === 'nonclassical-truth-table'
  const data = (isNonclassical ? proof.nonclassicalTruthTable : proof.indirectTruthTable)
    || { prompt: proof.description || '', choices: proof.choices || [] }
  const mcQuestions = useMemo(() => {
    if (Array.isArray(data.questions) && data.questions.length > 0) return data.questions
    if (!Array.isArray(data.choices) || data.choices.length === 0) return []
    return [{
      prompt: data.choicePrompt || '',
      choices: data.choices,
      answerIndex: proof.answerIndex ?? proof.answer ?? (Array.isArray(proof.answerIndices) ? proof.answerIndices[0] : undefined),
    }]
  }, [data, proof.answer, proof.answerIndex, proof.answerIndices])
  const problem = useMemo(() => ({ ...data, questions: mcQuestions, subquestions: mcQuestions }), [data, mcQuestions])
  const answer = mcQuestions.length
    ? mcQuestions.map((question) => question.answerIndex ?? question.answer ?? question.correctIndex)
    : proof.answer
  const instanceId = useId()
  const prompt = problem?.prompt || ''
  const argument = problem?.argument || {}
  const layout = argument.layout || problem?.layout
  const labels = useMemo(() => getArgumentLabels(argument), [argument])
  const notation = getNotation(logicSystem)
  const syntax = useMemo(() => getSyntax(notation), [notation])
  const Formula = useMemo(() => getFormulaClass(notation), [notation])
  const tokenizeStatement = useCallback(
    (statement) => (isNonclassical ? tokenizeNonclassical(statement) : tokenizeClassical(statement, syntax, Formula, notation)),
    [Formula, isNonclassical, notation, syntax]
  )
  const isHurley = notation === 'hurley'
  const statementText = formatTruthTableStatements(labels, notation, Boolean(argument.conclusion))
  const statementTex = logicStatementsToTex(labels, Boolean(argument.conclusion))
  const tableSpecs = useMemo(() => {
    return labels.map((statement) => {
      let tokens = tokenizeStatement(statement) || []
      if (!tokens.length) {
        tokens = statement ? [statement] : []
      }
      return {
        label: statement,
        tokens,
        headerTokens: tokens,
      }
    })
  }, [labels, tokenizeStatement])
  const normalizedToggleValues = useMemo(
    () => (isNonclassical ? normalizeToggleValues(problem.truthValueToggle, ['T', 'F', 'N']) : ['T', 'F']),
    [isNonclassical, problem.truthValueToggle]
  )
  const sandboxCellCount = useMemo(
    () => tableSpecs.reduce((count, table) => count + table.tokens.length, 0),
    [tableSpecs]
  )
  const defaultRow = useMemo(() => Array(sandboxCellCount).fill(''), [sandboxCellCount])

  const initialSelections = useMemo(
    () => mcQuestions.map((question, idx) => normalizeSubquestionSelection(
      question,
      savedState?.answers?.[idx] ?? (idx === 0 ? savedState?.ans : undefined)
    )),
    [mcQuestions, savedState?.ans, savedState?.answers]
  )
  const hasIncompleteSelection = (selectedValues) => selectedValues.some((value) => (
    Array.isArray(value) ? value.length === 0 : value === ''
  ))

  const initialSandboxRows = useMemo(() => {
    if (Array.isArray(savedState?.sandboxRows) && savedState.sandboxRows.length > 0) {
      return savedState.sandboxRows.map((row) =>
        defaultRow.map((_, idx) => toSymbol(row?.[idx]) || '')
      )
    }
    if (Array.isArray(savedState?.sandboxRow)) {
      return [defaultRow.map((_, idx) => toSymbol(savedState.sandboxRow[idx]) || '')]
    }
    return [defaultRow]
  }, [defaultRow, savedState?.sandboxRow, savedState?.sandboxRows])

  const [selectedValues, setSelectedValues] = useState(() => initialSelections)
  const [sandboxRows, setSandboxRows] = useState(() => initialSandboxRows)
  const [selectedColumns, setSelectedColumns] = useState([])
  const [selectedRows, setSelectedRows] = useState([])
  const draft = useDraftSave(onStateChange)

  useEffect(() => {
    setSelectedValues((prev) => (rowsEqual(prev, initialSelections) ? prev : initialSelections))
  }, [initialSelections])

  useEffect(() => {
    setSandboxRows((prev) => (matrixEqual(prev, initialSandboxRows) ? prev : initialSandboxRows))
  }, [initialSandboxRows])

  useEffect(() => {
    setSelectedColumns([])
  }, [sandboxCellCount])

  const saveDraft = (answers, rows) => draft.later({ answers, ans: answers[0] ?? '', sandboxRows: rows })

  const handleChoiceChange = (index, value) => {
    const next = [...selectedValues]
    next[index] = value
    setSelectedValues(next)
    saveDraft(next, sandboxRows)
  }

  const tableOffsets = useMemo(() => {
    let offset = 0
    return tableSpecs.map((table) => {
      const current = offset
      offset += table.tokens.length
      return current
    })
  }, [tableSpecs])
  const sandboxTableInputs = useMemo(
    () => tableSpecs.map((table, tableIndex) =>
      sandboxRows.map((row) => row.slice(tableOffsets[tableIndex], tableOffsets[tableIndex] + table.tokens.length))
    ),
    [sandboxRows, tableOffsets, tableSpecs]
  )
  const sandboxTables = useMemo(
    () => tableSpecs.map((table, tableIndex) => ({
      ...table,
      rows: sandboxTableInputs[tableIndex] ?? [],
    })),
    [sandboxTableInputs, tableSpecs]
  )

  const toggleColumn = (tableIndex, colIndex) => {
    setSelectedColumns((prev) => (
      prev.some((entry) => entry.tableIndex === tableIndex && entry.colIndex === colIndex)
        ? prev.filter((entry) => !(entry.tableIndex === tableIndex && entry.colIndex === colIndex))
        : [...prev, { tableIndex, colIndex }]
    ))
  }
  const toggleRow = (rowIndex) => {
    setSelectedRows((prev) =>
      prev.includes(rowIndex) ? prev.filter((entry) => entry !== rowIndex) : [...prev, rowIndex]
    )
  }

  const setRows = (next) => {
    setSandboxRows(next)
    saveDraft(selectedValues, next)
  }
  const handleSandboxChange = (tableIndex, rowIndex, colIndex, value) => {
    const next = sandboxRows.map((row, idx) => (idx === rowIndex ? [...row] : row))
    next[rowIndex][tableOffsets[tableIndex] + colIndex] = value
    setRows(next)
  }
  const handleAddRow = () => setRows([...sandboxRows, [...defaultRow]])

  const correctIndices = Array.isArray(answer)
    ? answer
    : (answer !== undefined && answer !== null ? [answer] : [])
  const solutionItems = useMemo(
    () =>
      mcQuestions.flatMap((mcq, qIdx) => {
        const expected = correctIndices[qIdx] ?? (isMultiSelectSubquestion(mcq)
          ? mcq?.answerIndices
          : mcq?.answerIndex ?? mcq?.answer ?? mcq?.correctIndex)
        const selection = normalizeSubquestionSelection(mcq, expected)
        const indices = Array.isArray(selection) ? selection : (selection === '' ? [] : [selection])
        const choices = getSubquestionChoices(mcq)
        if (indices.length === 0) return []
        return [{
          key: `solution-${qIdx}`,
          prompt: mcq?.prompt,
          content: indices.map((index) => choices[index]).join('; '),
        }]
      }),
    [correctIndices, mcQuestions]
  )
  const checker = useProblemChecker({
    answer,
    question: problem,
    getAnswer: () => ({
      answers: selectedValues,
      ans: selectedValues[0] ?? '',
      sandboxRows,
    }),
    isIncomplete: hasIncompleteSelection(selectedValues) || mcQuestions.length === 0,
    reset: () => {
      const answers = mcQuestions.map((question) => isMultiSelectSubquestion(question) ? [] : '')
      setSelectedValues(answers)
      setSandboxRows([[...defaultRow]])
      return { answers, ans: answers[0] ?? '', sandboxRows: [[...defaultRow]] }
    },
    onStateChange: draft.now,
    hasSolution: solutionItems.length > 0,
  })

  return (
    <ProblemFrame
      checker={checker}
      prompt={prompt}
      expandForContent
      solution={
        <Stack spacing={2}>
          {solutionItems.map((item) => (
            <Box key={item.key}>
              <PromptText content={item.prompt} variant="subtitle2" sx={{ ...sectionLabelSx, mb: 0.5, fontWeight: 600 }} />
              <Typography component="div" variant="body2" color="text.secondary">
                {item.content}
              </Typography>
            </Box>
          ))}
        </Stack>
      }
    >
            {argument.premises?.length > 0 && (
              <Box sx={{ width: '100%', display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
                {isHurley && isStackedLayout(layout) ? (
                  <Stack spacing={0.5} sx={{ fontSize: '1.1rem', fontFamily: 'var(--app-font-mono)' }}>
                    {argument.premises.map((premise, idx) => (
                      <Typography key={`premise-${idx}`} sx={{ fontSize: '1.1rem' }}>
                        {premise}
                      </Typography>
                    ))}
                    {argument.conclusion && (
                      <>
                        <Box sx={{ borderTop: (theme) => `1px solid ${theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)'}`, width: '140px', my: 0.5 }} />
                        <Typography sx={{ fontSize: '1.1rem' }}>
                          {argument.conclusion}
                        </Typography>
                      </>
                    )}
                  </Stack>
                ) : isHurley ? (
                  <Typography sx={{ fontSize: '1.1rem', fontFamily: 'var(--app-font-mono)' }}>
                    {labels.join(' / ')}
                  </Typography>
                ) : (
                  <Box sx={{ fontSize: '1.2rem', lineHeight: 1.6, overflowX: 'auto', overflowY: 'clip' }}>
                    <MathJaxFormula tex={statementTex} fallback={statementText} display={false} block />
                  </Box>
                )}
              </Box>
            )}

            {sandboxCellCount > 0 && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Sandbox (not graded)
                </Typography>
                <Box sx={{ width: '100%', overflowX: 'auto' }}>
                  <Box sx={{ display: 'inline-flex', flexDirection: 'column', minWidth: 'max-content' }}>
                    <TruthTableGrid
                      tables={sandboxTables}
                      tableInputs={sandboxTableInputs}
                      combined
                      selectedColumns={selectedColumns}
                      selectedRows={selectedRows}
                      onToggleColumn={toggleColumn}
                      onToggleRow={toggleRow}
                      onCellChange={handleSandboxChange}
                      showHurleySeparators={isHurley && Boolean(argument.conclusion)}
                      toggleValues={normalizedToggleValues}
                      shrinkWrap
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.25, width: '100%', pr: `${SELECTOR_LANE_WIDTH}px` }}>
                      <Button size="small" variant="outlined" onClick={handleAddRow}>
                        + Add row
                      </Button>
                    </Box>
                  </Box>
                </Box>
              </Box>
            )}

            <SubquestionChoiceList
              questions={mcQuestions}
              selectedValues={selectedValues}
              namePrefix={`${problemType}-${proof.questionId ?? proof.id ?? instanceId}-choice`}
              promptSx={{ ...sectionLabelSx, fontWeight: 500 }}
              disabled={checker.isLocked || isAssignmentLocked}
              onSingleChange={(qIdx, value) => handleChoiceChange(qIdx, Number(value))}
              onMultiChange={(qIdx, index, checked) => {
                const current = selectedValues[qIdx] || []
                handleChoiceChange(qIdx, checked ? [...current, index] : current.filter((value) => value !== index))
              }}
            />

    </ProblemFrame>
  )
}
