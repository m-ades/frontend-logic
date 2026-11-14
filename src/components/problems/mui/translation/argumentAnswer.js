import {
  parseArgumentLine,
  resolveExpectedArgument,
} from '@logic-app/logic-engine/argumentLine.js'

export function unwrapAnswer(source) {
  return source?.answer ? unwrapAnswer(source.answer) : source
}

// reads a stored answer or typed line as a complete argument or null
export function getExpectedArgument(source) {
  const answer = unwrapAnswer(source)
  if (!answer) return null
  const expected = typeof answer === 'string'
    ? parseArgumentLine(answer)
    : resolveExpectedArgument(answer)
  return !expected.error && expected.premises.length > 0 && expected.conclusion ? expected : null
}

// the engine marks bad formulas with wellformed instead of throwing
export function isWellformedArgument({ premises, conclusion }, Formula) {
  return [...premises, conclusion].every((text) => Formula.from(text).wellformed)
}

export function formatArgumentLine({ premises, conclusion }) {
  return `${premises.join(' / ')} // ${conclusion}`
}

// parses an argument line, reason explains why it cannot be used yet
export function parseArgumentStatus(argumentLine, Formula, fixReason, quantifierSymbols = []) {
  if (!argumentLine) return { ok: false, reason: '', parsed: null }
  if (quantifierSymbols.length > 0 && new RegExp(`[${quantifierSymbols.join('')}]`).test(argumentLine)) {
    return { ok: false, reason: 'Truth tables do not support quantifiers.', parsed: null }
  }
  const parsed = parseArgumentLine(argumentLine)
  if (parsed.error) return { ok: false, reason: parsed.error, parsed: null }
  if (!isWellformedArgument(parsed, Formula)) return { ok: false, reason: fixReason, parsed: null }
  return { ok: true, reason: '', parsed }
}
