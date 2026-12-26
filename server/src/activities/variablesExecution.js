import { VARIABLE_TYPES, validateGameState } from '../../../shared/variablesContract.mjs'
import { buildVariablesHarness, decodeVariablesFrame } from './variablesHarness.js'
import { runUninstrumented } from './plainRun.js'
import { VariablesSourceError } from './variablesSource.js'
import { executeJava } from '../services/executionService.js'
import { validateVariablesActivity } from '../validators/variablesActivity.js'

export async function executeVariables(body, config, options = {}) {
  let harness
  try { harness = buildVariablesHarness(body) }
  catch (error) {
    if (!(error instanceof VariablesSourceError)) throw error
    return runUninstrumented(body, error, options.executeJava || executeJava, config, options)
  }
  const result = await (options.executeJava || executeJava)({ sourceCode: harness.sourceCode }, config, options)
  const response = { ...result, stdout: null, gameState: null, activityValidation: null, bridgeError: null, sourceDiagnostic: null, sourceMap: harness.sourceMap }
  let frame
  try { frame = decodeVariablesFrame(result.stdout, harness.nonce) }
  catch {
    response.bridgeFailure = result.status.id === 3
    // Internal wire data is never displayed as learner console output.
    return response
  }
  response.stdout = frame.stdout
  if (frame.consoleTruncated) response.truncated = [...new Set([...(result.truncated || []), 'stdout'])]
  if (result.status.id !== 3) return response
  try {
    for (const [name, type] of Object.entries(VARIABLE_TYPES)) if (harness.declarations[name] !== undefined && harness.declarations[name] !== type) throw new Error(`Review the data type you chose for ${name}.`)
    response.gameState = validateGameState(frame.gameState)
  } catch (error) { response.bridgeError = error.message; return response }
  response.activityValidation = validateVariablesActivity(response.gameState, harness.declarations, harness.reportedVariables)
  response.activityValidation.completedSteps = response.activityValidation.checks.filter(check => check.typeMatches && check.valueMatches && check.printed).map(check => check.name)
  return response
}
