import { VARIABLE_TYPES, validateGameState } from '../../../shared/variablesContract.mjs'
import { buildVariablesHarness, decodeVariablesFrame } from './variablesHarness.js'
import { VariablesSourceError } from './variablesSource.js'
import { executeJava } from '../services/executionService.js'
import { validateVariablesActivity } from '../validators/variablesActivity.js'

export async function executeVariables(body, config, options = {}) {
  let harness
  try { harness = buildVariablesHarness(body) }
  catch (error) {
    if (!(error instanceof VariablesSourceError)) throw error
    return { stdout: null, stderr: null, compile_output: null, message: null, status: { id: null, description: 'Check your declarations' }, gameState: null, activityValidation: null, sourceDiagnostic: { line: error.line, message: error.message }, bridgeError: null, truncated: [] }
  }
  const result = await (options.executeJava || executeJava)({ sourceCode: harness.sourceCode }, config, options)
  const response = { ...result, stdout: null, gameState: null, activityValidation: null, bridgeError: null, sourceDiagnostic: null, diagnosticLineOffset: harness.lineOffset }
  let frame
  try { frame = decodeVariablesFrame(result.stdout, harness.nonce) }
  catch {
    if (result.status.id === 3) response.bridgeError = 'The runner did not return a valid game state. The scene was not changed.'
    // Internal wire data is never displayed as learner console output.
    return response
  }
  response.stdout = frame.stdout
  if (frame.consoleTruncated) response.truncated = [...new Set([...(result.truncated || []), 'stdout'])]
  if (result.status.id !== 3) return response
  try {
    for (const [name, type] of Object.entries(VARIABLE_TYPES)) if (harness.declarations[name] !== type) throw new Error(`Declare ${name} as ${type}.`)
    response.gameState = validateGameState(frame.gameState)
  } catch (error) { response.bridgeError = error.message; return response }
  response.activityValidation = validateVariablesActivity(response.gameState, harness.declarations)
  return response
}
