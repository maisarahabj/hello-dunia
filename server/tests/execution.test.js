import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { executionConfig } from '../src/config/executionConfig.js'
import { executeJava, normalizeResult, ExecutionError } from '../src/services/executionService.js'
import { validateExecution } from '../src/validators/executionRequest.js'
import { createExecutionLimits } from '../src/middleware/executionLimits.js'
import { authenticate } from '../src/middleware/authenticate.js'
import { createApp } from '../src/app.js'

const config = { ...executionConfig({ JUDGE0_API_KEY: 'test-secret' }), supabaseUrl: 'https://example.supabase.co', supabaseKey: 'public-test-key' }
const b64 = text => Buffer.from(text).toString('base64')
const reply = value => new Response(JSON.stringify(value), { status: 200 })
const accepted = { status: { id: 3, description: 'Accepted' }, stdout: b64('Hello 🌍\n'), stderr: null, compile_output: null }

test('input limits count UTF-8 bytes and reject grading/provider settings', () => {
  assert.deepEqual(validateExecution({ sourceCode: 'class Main {}' }, config), { sourceCode: 'class Main {}', stdin: '' })
  for (const body of [{ sourceCode: ' ' }, { sourceCode: 'a\0' }, { sourceCode: 'a', expected_output: 'x' }, { sourceCode: 'a', cpu_time_limit: 30 }, { sourceCode: 'a', stdin: 4 }]) assert.throws(() => validateExecution(body, config))
  assert.throws(() => validateExecution({ sourceCode: '🌍'.repeat(4097) }, config), { code: 'source-code-too-large' })
  assert.throws(() => validateExecution({ sourceCode: 'a', stdin: 'x'.repeat(4097) }, config), { code: 'stdin-too-large' })
})

test('submit once then poll; preserve Unicode and separate streams', async () => {
  const calls = []
  const result = await executeJava({ sourceCode: 'public class Main {}', stdin: 'é' }, config, { fetchImpl: async (url, options) => {
    calls.push({ url, options })
    return reply(calls.length === 1 ? { token: 'test-token' } : calls.length === 2 ? { status: { id: 2, description: 'Processing' } } : accepted)
  } })
  assert.equal(result.stdout, 'Hello 🌍\n'); assert.equal(result.stderr, null); assert.equal(result.compile_output, null)
  assert.equal(calls.filter(call => call.options.method === 'POST').length, 1)
  assert.equal(calls[0].options.headers['X-Auth-Token'], 'test-secret')
  const payload = JSON.parse(calls[0].options.body)
  assert.equal(Buffer.from(payload.stdin, 'base64').toString(), 'é')
  assert.equal(payload.expected_output, undefined); assert.equal(payload.enable_network, undefined)
  assert.equal(payload.cpu_time_limit, 5)
})

test('Java NZEC remains uncertain and diagnostics unchanged; compile status retained', () => {
  const diagnostic = "code.java:1: error: ';' expected\n"
  const result = normalizeResult({ status: { id: 11, description: 'Runtime Error (NZEC)' }, stderr: b64(diagnostic) }, config)
  assert.equal(result.stderr, diagnostic); assert.equal(result.errorClassification.phase, 'unknown'); assert.equal(result.errorClassification.certainty, 'uncertain')
  assert.equal(normalizeResult({ status: { id: 6, description: 'Compilation Error' }, compile_output: b64(diagnostic) }, config).compile_output, diagnostic)
  assert.equal(normalizeResult({ status: { id: 5, description: 'Time Limit Exceeded' } }, config).status.id, 5)
})

test('provider error bodies cannot leak API key and POST is never retried', async () => {
  let count = 0
  await assert.rejects(executeJava({ sourceCode: 'a' }, config, { fetchImpl: async () => { count++; return new Response('test-secret', { status: 401 }) } }), { code: 'execution-provider-auth-failed' })
  assert.equal(count, 1)
})

test('HTTP deadline covers polling and output has truncation metadata', async () => {
  await assert.rejects(executeJava({ sourceCode: 'a' }, { ...config, deadlineMs: 20 }, { fetchImpl: async () => reply({ token: 'queued' }) }), { code: 'execution-request-timeout' })
  const result = normalizeResult({ ...accepted, stdout: b64('x'.repeat(70000)) }, config)
  assert.equal(Buffer.byteLength(result.stdout), 65536); assert.deepEqual(result.truncated, ['stdout'])
})

test('deadline also aborts an unresponsive provider HTTP request', async () => {
  await assert.rejects(executeJava({ sourceCode: 'a' }, { ...config, deadlineMs: 25 }, {
    fetchImpl: async (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    }),
  }), { code: 'execution-request-timeout' })
})

test('provider response size and caller cancellation are bounded', async () => {
  await assert.rejects(executeJava({ sourceCode: 'a' }, { ...config, responseBytes: 30 }, {
    fetchImpl: async () => reply(accepted),
  }), { code: 'upstream-response-too-large' })
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(executeJava({ sourceCode: 'a' }, config, {
    signal: controller.signal,
    fetchImpl: async () => reply({ token: 'queued' }),
  }), { code: 'execution-request-cancelled' })
})

test('configuration rejects unsafe URLs, headers and unbounded limits', () => {
  for (const env of [
    { EXECUTION_PROVIDER: 'unknown' },
    { JUDGE0_API_URL: 'http://remote.example' },
    { JUDGE0_API_URL: 'https://name:secret@example.com' },
    { JUDGE0_AUTH_HEADER: 'Host' },
    { EXECUTION_TIME_LIMIT_SECONDS: '0' },
    { EXECUTION_MAX_CONCURRENT: '9999' },
  ]) assert.throws(() => executionConfig(env))
  assert.equal(executionConfig({ EXECUTION_PROVIDER: 'judge0', JUDGE0_API_URL: 'http://127.0.0.1:2358' }).provider, 'judge0')
})

test('user/global/concurrency limits expire and release slots', () => {
  let time = 0
  const limits = createExecutionLimits({ perUser: 1, global: 2, concurrency: 1 }, () => time)
  const release = limits.acquire('one')
  assert.throws(() => limits.acquire('two'), { code: 'execution-capacity-limit' })
  release(); release()
  assert.throws(() => limits.acquire('one'), { code: 'execution-rate-limit' })
  limits.acquire('two')()
  assert.throws(() => limits.acquire('three'), { code: 'execution-rate-limit' })
  time = 60001; limits.acquire('one')()
})

test('authentication verifies user remotely and rejects absent/invalid sessions', async () => {
  await assert.rejects(authenticate({ headers: {} }, config), { httpStatus: 401 })
  const req = { headers: { authorization: 'Bearer test.jwt.token' } }
  assert.equal(await authenticate(req, config, async (url, options) => {
    assert.equal(url, 'https://example.supabase.co/auth/v1/user')
    assert.equal(options.headers.authorization, req.headers.authorization)
    return reply({ id: 'learner-id' })
  }), 'learner-id')
  await assert.rejects(authenticate(req, config, async () => new Response('invalid', { status: 401 })), { httpStatus: 401 })
})

test('native HTTP endpoint enforces auth, origin, body and throttling', async t => {
  let runs = 0
  const server = createApp({ ...config, perUser: 2 }, {
    authenticate: async req => { if (!req.headers.authorization) throw new ExecutionError('sign-in-required', 401); return 'learner' },
    executeJava: async input => { runs++; assert.equal(input.sourceCode, 'class Main {}'); return normalizeResult(accepted, config) },
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}/api/executions`
  const post = (body, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  assert.equal((await post({ sourceCode: 'class Main {}' })).status, 401)
  assert.equal((await post({}, { origin: 'https://evil.example' })).status, 403)
  const response = await post({ sourceCode: 'class Main {}' }, { authorization: 'Bearer test' })
  assert.equal(response.status, 200); assert.equal((await response.json()).stdout, 'Hello 🌍\n')
  assert.equal((await post({ sourceCode: 'class Main {}', activityId: 'ignored?' }, { authorization: 'Bearer test' })).status, 400)
  assert.equal((await post({ sourceCode: 'class Main {}' }, { authorization: 'Bearer test' })).status, 429)
  assert.equal(runs, 1)
})

test('both local Vite ports reach Java execution; other origins remain blocked', async t => {
  let executions = 0
  const server = createApp(config, { authenticate: async () => 'fixture', executeJava: async () => { executions++; return normalizeResult(accepted, config) } })
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}/api/executions`
  const post = origin => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', origin }, body: JSON.stringify({ sourceCode: 'class Main {}' }) })
  for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174']) assert.equal((await post(origin)).status, 200)
  for (const origin of ['http://localhost:5175', 'https://other.example']) assert.equal((await post(origin)).status, 403)
  assert.equal(executions, 4)
  assert.deepEqual(executionConfig({ EXECUTION_ALLOWED_ORIGINS: 'https://hello.example' }).origins, ['https://hello.example'])
})
