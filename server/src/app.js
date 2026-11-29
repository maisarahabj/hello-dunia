import { createServer } from 'node:http'
import { authenticate } from './middleware/authenticate.js'
import { createExecutionLimits } from './middleware/executionLimits.js'
import { executeJava, ExecutionError } from './services/executionService.js'
import { validateExecution } from './validators/executionRequest.js'
import { executeVariables } from './activities/variablesExecution.js'
import { executeHealth } from './activities/healthExecution.js'
import { executeOutput } from './activities/outputExecution.js'

export function createApp(config, dependencies = {}) {
  const limits = createExecutionLimits(config)
  const verify = dependencies.authenticate || authenticate
  const execute = dependencies.executeJava || executeJava
  const variables = dependencies.executeVariables || executeVariables
  const health = dependencies.executeHealth || executeHealth
  const output = dependencies.executeOutput || executeOutput
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      if (res.destroyed) return
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(status === 429 ? { 'Retry-After': '60' } : {}) })
      res.end(JSON.stringify(data))
    }
    if (req.url === '/health' && req.method === 'GET') return send(200, { app: 'hello-dunia-server', status: 'ok', javaExecution: 'available', provider: config.provider, configured: Boolean(config.apiKey) || config.provider === 'judge0' })
    const variablesRequest = req.url === '/api/activities/L2P2/executions'
    const healthRequest = req.url === '/api/activities/L3P2/executions'
    const outputRequest = req.url === '/api/activities/L1P2/executions'
    const controlledRequest = variablesRequest || healthRequest
    if (req.url !== '/api/executions' && !controlledRequest && !outputRequest) return send(404, { error: 'not-found' })
    if (req.method !== 'POST') return send(405, { error: 'method-not-allowed' })
    let release
    const controller = new AbortController()
    const disconnect = () => { if (!res.writableEnded) controller.abort() }
    res.on('close', disconnect)
    try {
      limits.ip(req.socket.remoteAddress)
      if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed', 403)
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new ExecutionError('json-required', 415)
      const userId = await verify(req, config)
      release = limits.acquire(userId)
      let bytes = 0; const chunks = []
      if (Number(req.headers['content-length']) > config.bodyBytes) throw new ExecutionError('request-too-large', 413)
      for await (const chunk of req) {
        bytes += chunk.length
        if (bytes > config.bodyBytes) throw new ExecutionError('request-too-large', 413)
        chunks.push(chunk)
      }
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
      catch { throw new ExecutionError('invalid-json', 400) }
      if (controlledRequest && (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.mainBody !== 'string')) throw new ExecutionError('invalid-execution-request', 400)
      const input = validateExecution(controlledRequest ? { sourceCode: body.mainBody } : body, config)
      const result = variablesRequest ? await variables(input.sourceCode, config, { signal: controller.signal }) : healthRequest ? await health(input.sourceCode, config, { signal: controller.signal }) : outputRequest ? await output(input, config, { signal: controller.signal }) : await execute(input, config, { signal: controller.signal })
      send(200, result)
    } catch (error) {
      // Never log or forward arbitrary fetch errors, credentials or source code.
      if (!(error instanceof ExecutionError) || error.httpStatus >= 500 || error.httpStatus === 403) {
        console.warn('[execution]', JSON.stringify({ route: variablesRequest ? 'L2P2' : healthRequest ? 'L3P2' : 'java', code: error instanceof ExecutionError ? error.code : 'internal-server-error', upstreamStatus: error instanceof ExecutionError ? error.upstreamStatus : undefined }))
      }
      send(error instanceof ExecutionError ? error.httpStatus : 500, { error: error instanceof ExecutionError ? error.code : 'internal-server-error' })
    } finally { release?.(); res.off('close', disconnect) }
  })
  server.requestTimeout = 15000
  server.headersTimeout = 10000
  server.maxHeadersCount = 50
  return server
}
