import { executeJava } from '../services/executionService.js'

const withMessage = (validation, message) => ({ ...validation, messages: validation.passed ? [] : [message] })

// Execution success alone does not establish that the lesson's output matches.
export function validateOutputActivity(result) {
  const actual = typeof result.stdout === 'string' ? result.stdout.replace(/\r\n?/g, '\n').replace(/\n$/, '') : null
  return { passed: result.status?.id === 3 && !result.truncated?.includes('stdout') && actual === 'Ready Player One\nHello Dunia' }
}

export async function executeOutput(input, config, options = {}) {
  const result = await (options.executeJava || executeJava)(input, config, options)
  return { ...result, activityValidation: withMessage(validateOutputActivity(result), 'Compare your output with Your Task. Look at the spelling, the order and the line breaks.') }
}

export function validatePhase1Output(result) {
  if (result.status?.id !== 3 || result.truncated?.includes('stdout')) return { passed:false, nonemptyLineCount:0, avatarLines:[] }
  const lines = typeof result.stdout === 'string' ? result.stdout.replace(/\r\n?/g, '\n').split('\n').filter(line => line.trim()) : []
  return { passed:lines.length >= 1, nonemptyLineCount:lines.length, avatarLines:lines.slice(-2) }
}
export async function executePhase1Output(input, config, options = {}) {
  const result = await (options.executeJava || executeJava)(input, config, options)
  return { ...result, activityValidation:withMessage(validatePhase1Output(result), 'Your code ran, but no message appeared. Compare it with Your Task.') }
}
