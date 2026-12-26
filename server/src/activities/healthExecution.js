import { MAIN_PREFIX, MAIN_SUFFIX } from '../../../shared/variablesContract.mjs'
import { HEALTH_MISSIONS, validateHealthState } from '../../../shared/healthContract.mjs'
import { executeJava } from '../services/executionService.js'
import { wrapSource } from '../diagnostics/sourceMap.js'
import { runUninstrumented } from './plainRun.js'
import { HealthSourceError, parseHealthBody } from './healthSource.js'

export function decodeHealthOutput(stdout, declarations) {
  if (typeof stdout !== 'string') throw new Error('Keep the two supplied output statements so the game can read both health values.')
  const lines = stdout.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
  const values = {}
  if (lines.length !== 2) throw new Error('Report exactly originalHealth and health, once each.')
  for (const line of lines) {
    const match = line.match(/^(originalHealth|health)=([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/)
    if (!match || Object.hasOwn(values, match[1])) throw new Error('The health output is invalid. Keep the supplied output statements.')
    values[match[1]] = Number(match[2])
  }
  const state = validateHealthState({ ...values, sourceType: declarations.sourceType, targetType: declarations.targetType })
  const original = declarations.sourceType === 'float' || /[fF]$/.test(declarations.literal) ? Math.fround(declarations.original) : declarations.original
  let expected = original
  if (declarations.cast === 'int') expected = Math.trunc(expected)
  if (declarations.cast === 'float') expected = Math.fround(expected)
  if (declarations.targetType === 'float') expected = Math.fround(expected)
  const readNumber = value => declarations.targetType === 'float' ? Math.fround(value) : value
  if (Math.abs(state.originalHealth - original) > 1e-5 || Math.abs(readNumber(state.health) - expected) > 1e-6) throw new Error('The Java runner returned inconsistent health values. Please run again.')
  return state
}

export async function executeHealth(body, config, options = {}) {
  let declarations
  try { declarations = parseHealthBody(body) }
  catch (error) {
    if (!(error instanceof HealthSourceError)) throw error
    return runUninstrumented(body, error, options.executeJava || executeJava, config, options)
  }
  // The accepted source is executed by the existing Java compiler/runner. The
  // grammar proves names, types, conversion and output provenance; javac proves
  // assignment compatibility, including missing-cast errors.
  const { sourceCode, sourceMap } = wrapSource(MAIN_PREFIX, body, '\n' + MAIN_SUFFIX)
  const result = await (options.executeJava || executeJava)({ sourceCode }, config, options)
  const response = { ...result, sourceMap, gameState: null, activityValidation: null, bridgeError: null, sourceDiagnostic: null }
  if (result.status.id !== 3) return response
  try {
    if (result.truncated?.includes('stdout')) throw new Error('The health output was truncated. Please run again.')
    response.gameState = decodeHealthOutput(result.stdout, declarations)
    const state = response.gameState
    const mission = HEALTH_MISSIONS.find(m => m.sourceType === state.sourceType && m.targetType === state.targetType && m.cast === declarations.cast && Math.abs(m.original - state.originalHealth) < 1e-6 && Math.abs(m.result - state.health) < 1e-6)
    response.activityValidation = { passed: Boolean(mission), partial: true, missionId: mission?.id ?? null, messages: [mission ? 'Conversion verified.' : 'Your health was updated. Compare this conversion with the list above.'] }
  } catch (error) { response.bridgeError = error.message }
  return response
}
