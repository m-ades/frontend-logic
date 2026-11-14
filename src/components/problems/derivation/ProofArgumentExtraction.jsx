import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Box,
  Stack,
  Typography,
} from '@mui/material'
import ProofEditor from '../ProofEditor.jsx'
import FormulaField from '../mui/inputs/FormulaField.jsx'
import SymbolButtonRow from '../../ui/logic-engine/SymbolButtonRow.jsx'
import { getProofSymbolButtons, THEREFORE_SEPARATOR_BUTTONS } from '../../ui/logic-engine/symbolButtons.js'
import { useProblemChecker } from '../../../hooks/useProblemChecker.js'
import { getNotation, getSymbols } from '../../../lib/logicSystems.js'
import getFormulaClass from '@logic-app/logic-engine/symbolic/formula.js'
import getSyntax from '@logic-app/logic-engine/symbolic/libsyntax.js'
import { parseExtractionArgument } from '@logic-app/logic-engine/proofArgumentExtractionArgument.js'
import {
  getAssumptionDepths,
  getAssumptionRuleRequirements,
  parseAssumptionScopes,
} from '@logic-app/logic-engine/proofArgumentExtractionScopes.js'
import { mergeProvidedJustification } from '@logic-app/logic-engine/proofArgumentExtractionJustifications.js'
import { extractLines, getJustificationMeta } from './derivationUtils.js'
import { getFormulaKeyboardConfig } from '../mui/translation/symbolizationKeyboard.js'
import ProblemFrame from '../mui/frame/ProblemFrame.jsx'
import useIsPhone from '../../../hooks/useIsPhone.js'

function getQuestionLines(snapshot, logicSystem) {
  const formulas = Array.isArray(snapshot?.lines) ? snapshot.lines : []
  const supplied = Array.isArray(snapshot?.justifications) ? snapshot.justifications : []
  const { scopes } = parseAssumptionScopes(
    snapshot?.assumptionScopes,
    formulas.length,
    logicSystem
  )
  const depths = getAssumptionDepths(scopes, formulas.length)
  const scopeStarts = new Set(scopes.map(({ start }) => start))
  const requiredRules = new Map(
    getAssumptionRuleRequirements(scopes, logicSystem)
      .map(({ line, rules }) => [line, rules])
  )
  return formulas.map((formula, index) => ({
    formula,
    justification: String(supplied[index] ?? '').trim(),
    scopeDepth: depths[index],
    startsScope: scopeStarts.has(index),
    requiredRules: requiredRules.get(index) ?? null,
  }))
}

// every line needs a formula and a rule, whichever parts the author left for the student
function isProofFilledIn(derivationState, premises, fixedLines) {
  const proofLines = extractLines(derivationState, premises)
  return fixedLines.every((line, index) => {
    const entered = proofLines[premises.length + index]
    return Boolean(line.formula || String(entered?.formula ?? '').trim())
      && getJustificationMeta(mergeProvidedJustification(line.justification, entered?.justification)).hasRule
  })
}

function hasArgumentShape(value, premiseCount, Formula) {
  const parsed = parseExtractionArgument(value)
  if (!parsed || parsed.premises.length !== premiseCount) return false
  try {
    return [...parsed.premises, parsed.conclusion]
      .every((formula) => Formula.from(formula).wellformed)
  } catch {
    return false
  }
}

function unwrapProof(state) {
  return state?.ans ?? state ?? null
}

function getSavedDerivationState(savedState) {
  if (savedState?.derivationState !== undefined) return savedState.derivationState
  if (savedState?.proof) return { ans: savedState.proof }
  return null
}

/*
prems are fixed premises and lines are the derived formulas with the conclusion last
the student owns blank formulas, missing justification parts and the argument text
*/
export default function ProofArgumentExtraction({ proof, savedState, onStateChange }) {
  const { logicSystem } = proof
  const isPhone = useIsPhone()
  const argumentInputRef = useRef(null)
  const [resetVersion, setResetVersion] = useState(0)
  const snapshot = proof?.questionSnapshot
    ?? proof?.snapshot
    ?? proof
    ?? {}
  const premises = useMemo(
    () => (Array.isArray(snapshot?.prems) ? snapshot.prems : []),
    [snapshot?.prems]
  )
  const fixedLines = useMemo(
    () => getQuestionLines(snapshot, logicSystem),
    [logicSystem, snapshot?.assumptionScopes, snapshot?.justifications, snapshot?.lines]
  )
  const conclusion = fixedLines.at(-1)?.formula ?? ''
  const prompt = snapshot?.prompt || proof?.description || ''
  const notation = getNotation(logicSystem)
  const Formula = useMemo(() => getFormulaClass(notation), [notation])
  const argumentKeyboardConfig = useMemo(() => (
    getFormulaKeyboardConfig(
      [...premises, ...fixedLines.map((line) => line.formula)],
      notation === 'calgary'
    ) ?? { isPredicateMode: false, symbolizationKey: [] }
  ), [fixedLines, notation, premises])
  // the argument row offers the same special symbols as the derivation above it
  const argumentSymbolButtons = useMemo(() => {
    const proofSymbols = getProofSymbolButtons({
      symbols: getSymbols(logicSystem),
      syntax: getSyntax(notation),
      allowIndexedSymbols: notation === 'calgary',
      premises,
      conclusion,
    })
    return {
      desktop: [...proofSymbols, ...THEREFORE_SEPARATOR_BUTTONS.desktop],
      mobile: [...proofSymbols, ...THEREFORE_SEPARATOR_BUTTONS.mobile],
    }
  }, [conclusion, logicSystem, notation, premises])
  const [argumentLine, setArgumentLine] = useState(savedState?.argumentLine ?? '')
  const [derivationState, setDerivationState] = useState(() => getSavedDerivationState(savedState))

  useEffect(() => {
    if (savedState?.argumentLine !== undefined) setArgumentLine(savedState.argumentLine)
  }, [savedState?.argumentLine])

  useEffect(() => {
    setDerivationState(getSavedDerivationState(savedState))
  }, [savedState?.derivationState, savedState?.proof])

  const emitState = useCallback((updates = {}) => {
    onStateChange?.({ argumentLine, derivationState, ...updates })
  }, [argumentLine, derivationState, onStateChange])

  const handleArgumentChange = useCallback((value) => {
    setArgumentLine(value)
    emitState({ argumentLine: value })
  }, [emitState])

  const handleDerivationChange = useCallback((state) => {
    setDerivationState(state)
    emitState({ derivationState: state })
  }, [emitState])

  const checker = useProblemChecker({
    answer: null,
    question: snapshot,
    options: { ...(proof?.options || snapshot?.options || {}), logicSystem, notation },
    getAnswer: () => ({
      argumentLine,
      proof: unwrapProof(derivationState),
    }),
    isIncomplete: !hasArgumentShape(argumentLine, premises.length, Formula)
      || !isProofFilledIn(derivationState, premises, fixedLines),
    reset: () => {
      setArgumentLine('')
      setDerivationState(null)
      setResetVersion((value) => value + 1)
      return { argumentLine: '', derivationState: null }
    },
    onStateChange: emitState,
  })

  const derivationProof = useMemo(() => ({
    ...proof,
    premises,
    conclusion,
    ruleset: snapshot?.ruleset || proof?.ruleset,
    options: snapshot?.options || proof?.options,
    description: '',
  }), [conclusion, premises, proof, snapshot?.options, snapshot?.ruleset])
  const derivationKey = `${resetVersion}-${JSON.stringify(premises)}-${JSON.stringify(fixedLines)}`

  return (
    <ProblemFrame checker={checker} expandForContent prompt={prompt}>
      <Stack spacing={2.5}>
        <ProofEditor
          key={derivationKey}
          proof={derivationProof}
          savedState={derivationState}
          onStateChange={handleDerivationChange}
          fixedLines={fixedLines}
          hideActions
        />

        <Box sx={{ width: '100%', maxWidth: '34rem' }}>
          <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
            Corresponding argument
          </Typography>
          <FormulaField
            ref={argumentInputRef}
            value={argumentLine}
            onValueChange={handleArgumentChange}
            aria-label="Corresponding argument"
            placeholder={premises.length > 0 ? 'e.g. P, Q ∴ R' : 'e.g. ∴ R'}
            symbolizationKey={argumentKeyboardConfig.symbolizationKey}
            includeQuantifiers={argumentKeyboardConfig.isPredicateMode}
            extraInsertButtons={argumentSymbolButtons.mobile}
            predicateLetters={argumentKeyboardConfig.isPredicateMode
              ? argumentKeyboardConfig.predicateLetters
              : undefined}
            constantLetters={argumentKeyboardConfig.isPredicateMode
              ? argumentKeyboardConfig.constantLetters
              : undefined}
            variableLetters={argumentKeyboardConfig.isPredicateMode
              ? argumentKeyboardConfig.variableLetters
              : undefined}
            allowTherefore
            logicSystem={logicSystem}
          />
          {!isPhone && (
            <Box sx={{ mt: 0.75 }}>
              <SymbolButtonRow
                inputRef={argumentInputRef}
                includeQuantifiers={argumentKeyboardConfig.isPredicateMode}
                showBackspace={false}
                extraInsertButtons={argumentSymbolButtons.desktop}
                logicSystem={logicSystem}
              />
            </Box>
          )}
        </Box>
      </Stack>
    </ProblemFrame>
  )
}
