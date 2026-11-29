import test from 'node:test'
import assert from 'node:assert/strict'
import { requestJavaExecution } from '../src/features/editor/executionClient.js'
import { MAIN_PREFIX, MAIN_SUFFIX, mainBodyFromSource, VARIABLES_STARTER, variablesStarterCode, validateGameState } from '../../shared/variablesContract.mjs'

test('Run sends only code and the session token to our own backend', async () => {
  const expected = { stdout: 'Hello\n', stderr: null, compile_output: null, status: { id: 3, description: 'Accepted' } }
  const actual = await requestJavaExecution('public class Main {}', 'session-token', { fetchImpl: async (url, options) => {
    assert.equal(url, '/api/executions')
    assert.equal(options.headers.Authorization, 'Bearer session-token')
    assert.deepEqual(JSON.parse(options.body), { sourceCode: 'public class Main {}' })
    return new Response(JSON.stringify(expected))
  } })
  assert.deepEqual(actual, expected)
})

test('L1P2 remains full-source Java after adding the Variables main-body bridge', async () => {
  const source = 'public class Main { public static void main(String[] args) { System.out.println("hi"); } }'
  const result = await requestJavaExecution(source, 'session-token', { activityId: 'L1P2', fetchImpl: async (url, options) => {
    assert.equal(url, '/api/activities/L1P2/executions')
    assert.deepEqual(JSON.parse(options.body), { sourceCode: source })
    return new Response(JSON.stringify({ stdout: 'hi\n', status: { id: 3, description: 'Accepted' } }))
  } })
  assert.equal(result.stdout, 'hi\n')
})

test('infrastructure failures preserve actionable error codes without provider bodies', async () => {
  for (const [code, message] of [['authentication-unavailable', /sign-in could not be verified/], ['execution-provider-auth-failed', /API credentials/], ['execution-provider-unavailable', /could not connect/]]) {
    await assert.rejects(requestJavaExecution('code', 'session-token', { fetchImpl: async () => new Response(JSON.stringify({ error: code }), { status: 503 }) }), error => {
      assert.equal(error.code, code); assert.equal(error.httpStatus, 503); assert.match(error.message, message); return true
    })
  }
  await assert.rejects(requestJavaExecution('code', 'session-token', { fetchImpl: async () => new Response(JSON.stringify({ error: 'execution-backend-unavailable' }), { status: 503 }) }), /backend is not running.*npm run dev/)
})

test('Java failures and uncertain diagnostic classifications survive unchanged', async () => {
  const expected = { stdout: null, stderr: "Main.java:3: error: ';' expected\n", compile_output: null, status: { id: 11, description: 'Runtime Error (NZEC)' }, errorClassification: { phase: 'unknown', certainty: 'uncertain' } }
  assert.deepEqual(await requestJavaExecution('invalid Java', 'session-token', { fetchImpl: async () => new Response(JSON.stringify(expected)) }), expected)
})

test('missing sessions never submit; backend errors are distinct from program errors', async () => {
  let calls = 0
  await assert.rejects(requestJavaExecution('code', null, { fetchImpl: async () => { calls++ } }), /sign in again/)
  assert.equal(calls, 0)
  await assert.rejects(requestJavaExecution('code', 'session', { fetchImpl: async () => new Response(JSON.stringify({ error: 'execution-rate-limit' }), { status: 429 }) }), /Wait a minute/)
  await assert.rejects(requestJavaExecution('code', 'session', { fetchImpl: async () => new Response('<html>Unavailable</html>', { status: 502 }) }), /backend is running/)
})

test('Variables sends only the controlled main body to the activity endpoint', async () => {
  const result = { stdout: '', status: { id: 3, description: 'Accepted' }, gameState: { avatarX: 80, avatarY: 240, avatarName: 'Hello Dunia', moveSpeed: 3.5, isVisible: true } }
  const actual = await requestJavaExecution(VARIABLES_STARTER, 'session', { activityId: 'L2P2', fetchImpl: async (url, options) => {
    assert.equal(url, '/api/activities/L2P2/executions')
    assert.deepEqual(JSON.parse(options.body), { mainBody: mainBodyFromSource(VARIABLES_STARTER) })
    return new Response(JSON.stringify(result))
  } })
  assert.deepEqual(validateGameState(actual.gameState), result.gameState)
  assert.throws(() => mainBodyFromSource(VARIABLES_STARTER.replace('class Main', 'class Other')))
  assert.equal(variablesStarterCode(VARIABLES_STARTER.replace('class Main', 'class Other')), VARIABLES_STARTER)
  assert.equal(mainBodyFromSource(MAIN_PREFIX + 'int avatarX = 80;\n' + MAIN_SUFFIX), 'int avatarX = 80;\n')
})

test('controlled-source diagnostics are distinct from successful Java execution', async () => {
  const diagnostic = { status: { id: null, description: 'Check your declarations' }, gameState: null, sourceDiagnostic: { line: 3, message: 'Expected ;.' } }
  assert.deepEqual(await requestJavaExecution(VARIABLES_STARTER, 'session', { activityId: 'L2P2', fetchImpl: async () => new Response(JSON.stringify(diagnostic)) }), diagnostic)
})
