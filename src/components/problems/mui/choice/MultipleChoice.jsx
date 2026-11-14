import { useState, useEffect, useId, useMemo } from 'react'
import { Box } from '@mui/material'
import ProblemFrame from '../frame/ProblemFrame.jsx'
import { FieldsetChoiceGroup, SubquestionChoiceList } from './ChoiceGroup.jsx'
import { useProblemChecker } from '../../../../hooks/useProblemChecker.js'
import {
  getCompositeSubquestions,
  getSingleSelectAnswerIndex,
  hasNonEmptyAnswerIndices,
  isMultiSelectSubquestion,
} from '@logic-app/logic-engine/multiple-choice-utils.js'

const isMissingSingleValue = (value) => (
  value === '' || value === null || value === undefined
)

const normalizeCompositeAnswers = (subquestions, saved) => (
  subquestions.map((subq, idx) => {
    const savedValue = saved?.[idx]
    if (Array.isArray(savedValue)) {
      return savedValue.map(Number).filter((value) => Number.isFinite(value))
    }
    if (savedValue !== undefined && savedValue !== null && savedValue !== '') {
      return Number.isFinite(Number(savedValue)) ? Number(savedValue) : savedValue
    }
    return isMultiSelectSubquestion(subq) ? [] : ''
  })
)

const toggleIndex = (current, index, checked) => {
  const list = Array.isArray(current) ? current : []
  return checked ? [...new Set([...list, index])] : list.filter((value) => value !== index)
}

export default function MultipleChoice({ proof, savedState, onStateChange }) {
  const problem = proof.multipleChoice || { prompt: proof.description || '', choices: [] }
  const answer = proof.answer
  // keep answer restoration from restarting on every render
  const subquestions = useMemo(() => getCompositeSubquestions(problem), [problem])
  const isComposite = subquestions.length > 0
  const isMultiSelect = !isComposite && (
    Array.isArray(answer)
    || hasNonEmptyAnswerIndices(problem)
    || problem?.multiSelect
  )
  const autoGroupId = useId()
  const groupBase = proof.questionId ? `aq-${proof.questionId}` : `mc-${autoGroupId}`
  const choices = Array.isArray(problem?.choices) ? problem.choices : []

  const restore = (saved) => (
    isComposite
      ? normalizeCompositeAnswers(subquestions, saved?.answers)
      : isMultiSelect
        ? (Array.isArray(saved?.ans) ? saved.ans.map(Number) : [])
        : (saved?.ans !== undefined ? String(saved.ans) : '')
  )
  const [selectedValue, setSelectedValue] = useState(() => restore(savedState))

  const isIncomplete = isComposite
    ? subquestions.some((subq, idx) => (
        isMultiSelectSubquestion(subq)
          ? !Array.isArray(selectedValue?.[idx]) || selectedValue[idx].length === 0
          : isMissingSingleValue(selectedValue?.[idx])
      ))
    : isMultiSelect
      ? !Array.isArray(selectedValue) || selectedValue.length === 0
      : isMissingSingleValue(selectedValue)

  const correctAnswer = answer ?? problem?.answer ?? problem?.answerIndex ?? problem?.answerIndices
  const checker = useProblemChecker({
    answer,
    question: problem,
    options: { partialCredit: Boolean(proof.partialCredit ?? problem?.partialCredit) },
    getAnswer: () => (
      isComposite
        ? { answers: selectedValue }
        : isMultiSelect
          ? selectedValue
          : parseInt(selectedValue, 10)
    ),
    isIncomplete,
    reset: () => setSelectedValue(restore(null)),
    onStateChange,
    hasSolution: isComposite || correctAnswer != null,
  })

  useEffect(() => {
    setSelectedValue(restore(savedState))
  }, [savedState?.ans, savedState?.answers, isComposite, isMultiSelect, subquestions])

  const select = (next, saved) => {
    setSelectedValue(next)
    onStateChange?.(saved)
    checker.dismiss()
  }
  const setSubquestion = (index, value) => {
    if (checker.isLocked) return
    const next = Array.isArray(selectedValue) ? [...selectedValue] : []
    next[index] = value
    select(next, { answers: next })
  }

  return (
    <ProblemFrame
      checker={checker}
      prompt={problem?.prompt || ''}
      solution={isComposite ? (
        <SubquestionChoiceList
          questions={subquestions}
          selectedValues={subquestions.map((subq) => (
            isMultiSelectSubquestion(subq)
              ? (Array.isArray(subq.answerIndices) ? subq.answerIndices : [])
              : getSingleSelectAnswerIndex(subq)
          ))}
          namePrefix={`${groupBase}-reveal`}
          disabled
        />
      ) : (
        <FieldsetChoiceGroup
          choices={choices}
          isMultiSelect={isMultiSelect}
          selectedValue={correctAnswer}
          name={`${groupBase}-reveal`}
          disabled
        />
      )}
    >
      {isComposite ? (
        <SubquestionChoiceList
          questions={subquestions}
          selectedValues={selectedValue}
          namePrefix={`${groupBase}-subq`}
          disabled={checker.isLocked}
          onSingleChange={(subIdx, value) => setSubquestion(subIdx, value === '' ? '' : Number(value))}
          onMultiChange={(subIdx, choiceIndex, checked) => setSubquestion(subIdx, toggleIndex(selectedValue?.[subIdx], choiceIndex, checked))}
        />
      ) : (
        <Box>
          <FieldsetChoiceGroup
            choices={choices}
            isMultiSelect={isMultiSelect}
            selectedValue={selectedValue}
            name={`${groupBase}-single`}
            onSingleChange={(value) => select(value, { ans: parseInt(value, 10) })}
            onMultiChange={(choiceIndex, checked) => {
              const next = toggleIndex(selectedValue, choiceIndex, checked)
              select(next, { ans: next })
            }}
          />
        </Box>
      )}
    </ProblemFrame>
  )
}
