import { ExecutionError } from '../services/executionService.js'

export function validateExecution(body, config) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !['sourceCode', 'stdin'].includes(key))) throw new ExecutionError('invalid-execution-request', 400)
  if (typeof body.sourceCode !== 'string' || !body.sourceCode.trim() || body.sourceCode.includes('\0')) throw new ExecutionError('invalid-source-code', 400)
  if (Buffer.byteLength(body.sourceCode) > config.sourceBytes) throw new ExecutionError('source-code-too-large', 413)
  const stdin = body.stdin ?? ''
  if (typeof stdin !== 'string' || stdin.includes('\0')) throw new ExecutionError('invalid-stdin', 400)
  if (Buffer.byteLength(stdin) > config.stdinBytes) throw new ExecutionError('stdin-too-large', 413)
  return { sourceCode: body.sourceCode, stdin }
}
