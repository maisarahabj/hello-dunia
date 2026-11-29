import { setTimeout as delay } from 'node:timers/promises'

export class ExecutionError extends Error {
  constructor(code, httpStatus = 502) { super(code); this.code = code; this.httpStatus = httpStatus }
}

export async function boundedJson(response, maxBytes) {
  const chunks = []; let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > maxBytes) throw new ExecutionError('upstream-response-too-large')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw new ExecutionError('invalid-upstream-response') }
}

export function normalizeResult(raw, config) {
  const status = raw.status
  if (!status || !Number.isInteger(status.id) || typeof status.description !== 'string') throw new ExecutionError('invalid-upstream-status')
  const truncated = []
  const decode = field => {
    if (raw[field] == null) return null
    if (typeof raw[field] !== 'string') throw new ExecutionError('invalid-upstream-output')
    const bytes = Buffer.from(raw[field], 'base64')
    if (bytes.length > config.outputBytes) truncated.push(field)
    return bytes.subarray(0, config.outputBytes).toString('utf8')
  }
  let classification = { phase: null, certainty: 'not-applicable' }
  if (status.id === 6) classification = { phase: 'compilation', certainty: 'provider-reported' }
  else if ([7, 8, 9, 10, 11, 12].includes(status.id)) classification = {
    phase: 'unknown', certainty: 'uncertain',
    reason: 'Provider reports a runtime failure. Java compilation and runtime diagnostics may both appear in stderr; this status does not reliably distinguish them.',
  }
  else if (status.id === 5) classification = { phase: 'execution-time-limit', certainty: 'provider-reported' }
  else if (status.id !== 3) classification = { phase: 'unknown', certainty: 'uncertain' }
  return {
    stdout: decode('stdout'), stderr: decode('stderr'), compile_output: decode('compile_output'),
    message: decode('message'), status: { id: status.id, description: status.description },
    time: raw.time ?? null, memory: raw.memory ?? null,
    errorClassification: classification, truncated,
  }
}

// Execution only: no expected_output, activity IDs, scoring, database writes or AI calls.
export async function executeJava(input, config, { fetchImpl = fetch, signal: callerSignal } = {}) {
  if (!config.apiKey && config.provider === 'onlinecompiler') throw new ExecutionError('execution-provider-not-configured', 503)
  const deadline = AbortSignal.timeout(config.deadlineMs)
  const signal = callerSignal ? AbortSignal.any([deadline, callerSignal]) : deadline
  const headers = { 'Content-Type': 'application/json' }
  if (config.apiKey) headers[config.authHeader] = config.apiKey
  const request = async (path, options = {}) => {
    const response = await fetchImpl(`${config.baseUrl}${path}`, { ...options, headers, signal, redirect: 'error' })
    // Never return upstream error bodies/headers: they could echo credentials.
    if (!response.ok) {
      await response.body?.cancel()
      const credentialsRejected = response.status === 401 || response.status === 403
      const error = new ExecutionError(response.status === 429 ? 'execution-provider-busy' : credentialsRejected ? 'execution-provider-auth-failed' : 'execution-provider-request-failed', response.status === 429 || credentialsRejected ? 503 : 502)
      error.upstreamStatus = response.status
      throw error
    }
    return boundedJson(response, config.responseBytes)
  }
  try {
    let raw = await request('/submissions?base64_encoded=true&wait=false', {
      method: 'POST',
      body: JSON.stringify({
        language_id: config.languageId,
        source_code: Buffer.from(input.sourceCode, 'utf8').toString('base64'),
        stdin: Buffer.from(input.stdin || '', 'utf8').toString('base64'),
        cpu_time_limit: config.runSeconds, wall_time_limit: config.runSeconds,
      }),
    })
    const token = raw.token
    while (!raw.status || raw.status.id === 1 || raw.status.id === 2) {
      if (typeof token !== 'string' || !/^[\w-]{1,128}$/.test(token)) throw new ExecutionError('invalid-upstream-token')
      await delay(350, undefined, { signal })
      raw = await request(`/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=stdout,stderr,compile_output,message,status,time,memory`)
    }
    return normalizeResult(raw, config)
  } catch (error) {
    if (deadline.aborted) throw new ExecutionError('execution-request-timeout', 504)
    if (callerSignal?.aborted) throw new ExecutionError('execution-request-cancelled', 499)
    if (error instanceof ExecutionError) throw error
    throw new ExecutionError('execution-provider-unavailable', 502)
  }
}
