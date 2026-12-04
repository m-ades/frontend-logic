import { useState, useEffect, useId } from 'react'
import { FormControl, FormControlLabel, Radio, RadioGroup } from '@mui/material'
import ProblemFrame, { choiceLabelSx, choiceLabelWithGapSx } from '../frame/ProblemFrame.jsx'
import { useProblemChecker } from '../../../../hooks/useProblemChecker.js'

const TruthChoices = ({ value, onChange, name, disabled }) => (
  <FormControl component="fieldset" sx={{ width: '100%' }}>
    <RadioGroup value={value} onChange={onChange} name={name}>
      <FormControlLabel value="true" control={<Radio disabled={disabled} />} label="True" sx={onChange ? choiceLabelWithGapSx : undefined} />
      <FormControlLabel value="false" control={<Radio disabled={disabled} />} label="False" sx={onChange ? choiceLabelSx : undefined} />
    </RadioGroup>
  </FormControl>
)

export default function EvaluateTruth({ proof, savedState, onStateChange }) {
  const problem = proof.evaluateTruth || proof.description || ''
  const answer = proof.answer
  const prompt = typeof problem === 'string' ? problem : (problem?.prompt || '')
  const toValue = (ans) => (ans === undefined ? '' : ans ? 'true' : 'false')
  const [selectedValue, setSelectedValue] = useState(toValue(savedState?.ans))
  const baseId = useId()
  const groupName = `evaluate-truth-${proof.questionId ?? baseId}`

  const checker = useProblemChecker({
    answer,
    question: problem,
    getAnswer: () => selectedValue === 'true',
    isIncomplete: selectedValue === '',
    reset: () => setSelectedValue(''),
    onStateChange,
    hasSolution: typeof answer === 'boolean',
  })

  useEffect(() => setSelectedValue(toValue(savedState?.ans)), [savedState?.ans])

  const handleChange = (event) => {
    setSelectedValue(event.target.value)
    onStateChange?.({ ans: event.target.value === 'true' })
    checker.dismiss()
  }

  return (
    <ProblemFrame
      checker={checker}
      prompt={prompt}
      solution={<TruthChoices value={answer ? 'true' : 'false'} name={`${groupName}-reveal`} disabled />}
    >
      <TruthChoices value={selectedValue} onChange={handleChange} name={groupName} />
    </ProblemFrame>
  )
}
