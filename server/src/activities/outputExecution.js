import { executeJava } from '../services/executionService.js'

// Execution success alone does not establish that the lesson's output matches.
export function validateOutputActivity(result) {
  const actual = typeof result.stdout === 'string' ? result.stdout.replace(/\r\n?/g, '\n').replace(/\n$/, '') : null
  return { passed: result.status?.id === 3 && !result.truncated?.includes('stdout') && actual === 'Ready Player One\nHello Dunia' }
}

export async function executeOutput(input, config, options = {}) {
  const result = await (options.executeJava || executeJava)(input, config, options)
  return { ...result, activityValidation: validateOutputActivity(result) }
}
