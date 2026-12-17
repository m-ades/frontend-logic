import SymbolicTranslation from './mui/translation/SymbolicTranslation.jsx'
import MultipleChoice from './mui/choice/MultipleChoice.jsx'
import EvaluateTruth from './mui/choice/EvaluateTruth.jsx'
import SingleRowTruthTable from './truth-table/SingleRowTruthTable.jsx'
import ComboTranslationTruthTable from './mui/translation/ComboTranslationTruthTable.jsx'
import ComboTranslationDerivation from './mui/translation/ComboTranslationDerivation.jsx'
import SandboxTruthTable from './truth-table/SandboxTruthTable.jsx'
import PartialTruthTable from './truth-table/PartialTruthTable.jsx'
import TruthTableEditor from './truth-table/TruthTableEditor.jsx'
import ProofArgumentExtraction from './derivation/ProofArgumentExtraction.jsx'
import ProofEditor from './ProofEditor.jsx'
import { isDerivationProblemType } from '../../lib/logicSystems.js'

const COMPONENTS = {
  'symbolic-translation': SymbolicTranslation,
  'multiple-choice': MultipleChoice,
  'evaluate-truth': EvaluateTruth,
  'single-row-truth-table': SingleRowTruthTable,
  'combo-translation-truth-table': ComboTranslationTruthTable,
  'combo-translation-derivation': ComboTranslationDerivation,
  'proof-argument-extraction': ProofArgumentExtraction,
  'indirect-truth-table': SandboxTruthTable,
  'nonclassical-truth-table': SandboxTruthTable,
  'partial-truth-table': PartialTruthTable,
  'truth-table': TruthTableEditor,
}

// picks the renderer for a question, untyped questions are derivations
export default function LogicProblem({ proof, savedState, onStateChange }) {
  if (!proof.type || isDerivationProblemType(proof.type)) {
    // an edited argument starts a fresh derivation
    const argumentKey = JSON.stringify({ premises: proof.premises || [], conclusion: proof.conclusion || '' })
    return <ProofEditor key={argumentKey} proof={proof} savedState={savedState} onStateChange={onStateChange} />
  }
  const Component = COMPONENTS[proof.type]
  if (!Component) return <div>Unknown problem type: {proof.storedType}</div>
  return <Component proof={proof} savedState={savedState} onStateChange={onStateChange} />
}
