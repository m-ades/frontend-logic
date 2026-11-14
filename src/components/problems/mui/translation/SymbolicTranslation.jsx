import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Box, Typography } from '@mui/material'
import ProblemFrame from '../frame/ProblemFrame.jsx'
import FormulaField from '../inputs/FormulaField.jsx'
import SymbolButtonRow from '../../../ui/logic-engine/SymbolButtonRow.jsx'
import { IDENTITY_BUTTON, SLASH_SEPARATOR_BUTTONS, THEREFORE_SEPARATOR_BUTTONS } from '../../../ui/logic-engine/symbolButtons.js'
import { useDraftSave } from '../../../../hooks/useDraftSave.js'
import { useProblemChecker } from '../../../../hooks/useProblemChecker.js'
import RichText from '../../../ui/RichText.jsx'
import { tidyFormula } from '@logic-app/logic-engine/symbolic/formula.js'
import { sanitizeRichHtml } from '../../../../utils/sanitizeRichHtml.js'
import {
  ST_PREDICATE_VARIABLES,
  getConstantLettersFromKey,
  getConstantLettersFromPromptAndKey,
  getPredicateLettersFromKey,
  getVariableLettersOnly,
  isPredicateLogicKey,
  promptImpliesPredicateLogic,
} from './symbolizationKeyboard.js'
import { getNotation, getSymbols } from '../../../../lib/logicSystems.js'
import { displayIndexedSymbolsForNotation } from '../../../../lib/indexedSymbols.js'
import useIsPhone from '../../../../hooks/useIsPhone.js'
import {
  isCompleteTranslationAnswer,
  mapTranslationAnswer,
  parseTranslationAnswer,
} from '@logic-app/logic-engine/translation-answer.js'

/*
legacy prompts contain instructions and sentence text in one html value
explicit sentence data bypasses this compatibility split
the returned sentence is plain text for tex rendering
*/
function resolveTranslationText(rawPrompt, explicitSentence) {
  const prompt = String(rawPrompt ?? '')
  const sentence = String(explicitSentence ?? '').trim()
  if (sentence) return { prompt, sentence }
  if (!prompt) return { prompt: '', sentence: '' }
  if (typeof DOMParser === 'undefined' || !/<[^>]+>/.test(prompt)) {
    return { prompt: '', sentence: prompt.trim() }
  }

  const document = new DOMParser().parseFromString(sanitizeRichHtml(prompt), 'text/html')
  const instructionNodes = Array.from(
    document.body.querySelectorAll('.instructions, .instruction')
  ).filter((node) => !node.parentElement?.closest('.instructions, .instruction'))
  const instructionHtml = instructionNodes.map((node) => node.outerHTML).join('')
  instructionNodes.forEach((node) => node.remove())
  const legacySentence = Array.from(document.body.childNodes)
    .map((node) => node.textContent || '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  return {
    prompt: instructionHtml,
    sentence: legacySentence,
  }
}

export default function SymbolicTranslation({ proof, savedState, onStateChange }) {
  const { logicSystem } = proof
  const translation = proof.translation || proof.description || ''
  const problem = typeof translation === 'string'
    ? { prompt: translation, legend: proof.legend || '' }
    : {
        ...translation,
        legend: proof.legend ?? translation.legend ?? '',
        prompt: translation.prompt || proof.description || '',
        question_snapshot: proof.snapshot || {},
      }
  const answer = proof.answer
  const isPhone = useIsPhone()
  const notation = getNotation(logicSystem)
  const symbols = getSymbols(logicSystem)
  const normalizeAnswer = useCallback(
    (value) => mapTranslationAnswer(
      value,
      notation,
      (statement) => tidyFormula(statement, notation)
    ),
    [notation]
  )
  const displayAnswer = useCallback(
    (value) => mapTranslationAnswer(
      normalizeAnswer(value),
      notation,
      (statement) => displayIndexedSymbolsForNotation(statement, notation)
    ),
    [normalizeAnswer, notation]
  )
  const expectedAnswer = parseTranslationAnswer(answer, notation)
  const hasMultipleStatements = expectedAnswer.statements.length > 1
  const hasConclusion = expectedAnswer.hasConclusion
  // separator keys must remain available when the answer key is hidden
  const separatorButtons = notation === 'calgary' ? THEREFORE_SEPARATOR_BUTTONS : SLASH_SEPARATOR_BUTTONS
  const allowIndexedSymbols = notation === 'calgary'
  const [inputValue, setInputValue] = useState(
    () => displayAnswer(savedState?.ans || '')
  )
  const formulaInputRef = useRef(null)
  const hasHydratedRef = useRef(false)
  const lastSavedRef = useRef(null)
  // a blur after submitting must not overwrite the saved submission with the same answer
  const draft = useDraftSave((state) => {
    if (Object.keys(state).length === 1 && state.ans === lastSavedRef.current) return
    lastSavedRef.current = state.ans
    onStateChange?.(state)
  }, 200)
  const rawPrompt = problem?.prompt || problem?.question_snapshot?.prompt || ''
  const explicitSentence = problem?.sentence || problem?.question_snapshot?.sentence || ''
  const { prompt, sentence } = useMemo(
    () => resolveTranslationText(rawPrompt, explicitSentence),
    [explicitSentence, rawPrompt]
  )
  const symbolizationKeyRaw = problem?.symbolizationKey
    ?? problem?.symbolization_key
    ?? problem?.question_snapshot?.symbolizationKey
    ?? problem?.question_snapshot?.symbolization_key
  // key lines
  const symbolizationKey = Array.isArray(symbolizationKeyRaw)
    ? symbolizationKeyRaw.filter(Boolean)
    : (typeof symbolizationKeyRaw === 'string'
      ? symbolizationKeyRaw.split('\n').map((line) => line.trim()).filter(Boolean)
      : [])
  const legacyLegend = symbolizationKey.length === 0
    ? (problem?.legend || problem?.question_snapshot?.legend)
    : ''

  const isPredicate = isPredicateLogicKey(symbolizationKey, allowIndexedSymbols) || promptImpliesPredicateLogic(rawPrompt)
  const predicateLetters = isPredicate
    ? getPredicateLettersFromKey(symbolizationKey, allowIndexedSymbols)
    : []
  const constantsFromKey = getConstantLettersFromKey(symbolizationKey, allowIndexedSymbols)
  const constantLetters = isPredicate
    ? (constantsFromKey.length > 0
        ? constantsFromKey
        : (symbolizationKey.length === 0
            ? getConstantLettersFromPromptAndKey(rawPrompt, symbolizationKey, 3)
            : []))
    : []
  const variableLetters = isPredicate ? ST_PREDICATE_VARIABLES : []
  // plain letters are typeable so desktop only gets subscripted ones
  const indexedLetterButtons = allowIndexedSymbols
    ? (isPredicate
        ? [...predicateLetters, ...constantLetters, ...variableLetters]
        : getVariableLettersOnly(symbolizationKey)
      )
        .map((letter) => displayIndexedSymbolsForNotation(letter, notation))
        .filter((letter) => /[₀-₉]/.test(letter))
        .map((letter) => ({ insert: letter, label: letter }))
    : []

  const scheduleStateSave = (value) => draft.later({ ans: normalizeAnswer(value) })
  const applyTidiedValue = (value) => {
    const displayed = displayAnswer(value)
    setInputValue(displayed)
    scheduleStateSave(displayed)
  }
  
  const checker = useProblemChecker({
    answer,
    question: problem,
    getAnswer: () => normalizeAnswer(inputValue),
    isIncomplete: !isCompleteTranslationAnswer(inputValue, notation),
    reset: () => setInputValue(''),
    onStateChange: (state) => {
      if (state?.ans !== undefined) setInputValue(displayAnswer(state.ans))
      draft.now(state)
    },
  })

  useEffect(() => {
    if (hasHydratedRef.current) return
    if (savedState?.ans !== undefined) {
      hasHydratedRef.current = true
      const tidied = normalizeAnswer(savedState.ans)
      setInputValue(displayAnswer(tidied))
      lastSavedRef.current = tidied
    }
  }, [displayAnswer, normalizeAnswer, savedState?.ans])


  return (
    <ProblemFrame
      checker={checker}
      prompt={prompt}
      solution={
        <FormulaField
          value={displayAnswer(answer ?? '')}
          readOnly
          aria-label="Correct translation"
          logicSystem={logicSystem}
        />
      }
    >
      {sentence && (
        <Box
          sx={{
            display: 'inline-block',
            alignSelf: 'flex-start',
            width: 'fit-content',
            maxWidth: '100%',
            px: 1.25,
            py: 0.75,
            mb: 1.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'action.hover',
            fontSize: '1.171875rem',
            lineHeight: 1.6,
            overflowWrap: 'anywhere',
          }}
        >
          {sentence}
        </Box>
      )}
      {symbolizationKey.length > 0 && (
        <Box sx={{ mb: 1, mt: 1 }}>
          <Typography variant="body2" sx={{ mb: 0.5, fontWeight: 600 }}>
            Symbolization key
          </Typography>
          <Box component="ul" sx={{ pl: 3, m: 0, color: 'text.secondary' }}>
            {symbolizationKey.map((line, index) => (
              <Typography
                key={`${line}-${index}`}
                component="li"
                variant="body2"
                sx={{ mb: 0.5 }}
              >
                {displayIndexedSymbolsForNotation(line, notation)}
              </Typography>
            ))}
          </Box>
        </Box>
      )}
      {legacyLegend && (
        <RichText content={legacyLegend} variant="body2" sx={{ mb: 1, color: 'text.secondary' }} />
      )}
      <FormulaField
        ref={formulaInputRef}
        value={inputValue}
        onValueChange={(value) => {
          setInputValue(value)
          scheduleStateSave(value)
        }}
        onBlur={() => applyTidiedValue(inputValue)}
        onEnterKey={() => checker.check()}
        placeholder={hasMultipleStatements
          ? (hasConclusion
              ? (notation === 'calgary'
                  ? 'e.g. P, Q ∴ R'
                  : 'e.g. P / Q // R')
              : (notation === 'calgary'
                  ? `e.g. P ${symbols.and} Q, ${symbols.not}R`
                  : `e.g. P ${symbols.and} Q / ${symbols.not}R`))
          : `e.g. P ${symbols.and} Q`}
        aria-label="Your translation"
        symbolizationKey={symbolizationKey}
        includeQuantifiers={isPredicate}
        extraInsertButtons={isPredicate ? [IDENTITY_BUTTON, ...separatorButtons.mobile] : separatorButtons.mobile}
        allowTherefore
        predicateLetters={isPredicate ? predicateLetters : undefined}
        constantLetters={isPredicate ? constantLetters : undefined}
        variableLetters={isPredicate ? variableLetters : undefined}
        logicSystem={logicSystem}
      />
      {!isPhone && (
        <Box sx={{ mt: 1 }}>
          <SymbolButtonRow
            inputRef={formulaInputRef}
            includeQuantifiers={isPredicate}
            showBackspace={false}
            logicSystem={logicSystem}
            extraInsertButtons={[...indexedLetterButtons, ...separatorButtons.desktop]}
          />
        </Box>
      )}
    </ProblemFrame>
  )
}
