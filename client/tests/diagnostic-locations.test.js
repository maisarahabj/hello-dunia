import test from 'node:test'
import assert from 'node:assert/strict'
import { requestJavaExecution } from '../src/features/editor/executionClient.js'
import { MAIN_PREFIX, MAIN_SUFFIX } from '../../shared/variablesContract.mjs'

const respond = (diagnostics, task) => async () => new Response(JSON.stringify({ status: { id: 6 }, diagnostics, ...(task ? { task } : {}) }))
const run = (code, activityId, fetchImpl) => requestJavaExecution(code, 'session', { activityId, fetchImpl })

test('server lines become editor lines for every main() layout', async () => {
  const reply = respond([{ line: 2, column: 5 }, { line: null, column: null }], { messages: [{ message: 'x', line: 1 }] })
  const standard = await run(`${MAIN_PREFIX}int a = 1;\nint b\n${MAIN_SUFFIX}`, 'L2P2', reply)
  assert.deepEqual(standard.diagnostics, [{ line: 4, column: 5 }, { line: null, column: null }]); assert.equal(standard.task.messages[0].line, 3)
  const spaced = await run('\npublic class Main\n{\n\n  public static void main(String[] args)\n  {\nint a = 1;\nint b\n  }\n}', 'L3P2', reply)
  assert.equal(spaced.diagnostics[0].line, 8)
  const inline = await run('public class Main { public static void main(String[] args) { int a } }', 'L2P2', respond([{ line: 1, column: 2 }]))
  assert.deepEqual(inline.diagnostics, [{ line: 1, column: 62 }])
  assert.equal((await run('int a', 'L4P2', respond([{ line: 1, column: 2 }]))).diagnostics[0].line, 1)
})

test('service failures are separated from things a learner can act on', async () => {
  for (const [code, expected] of [['execution-provider-auth-failed', false], ['internal-server-error', false], ['execution-rate-limit', true]]) await assert.rejects(run('x', 'L4P2', async () => new Response(JSON.stringify({ error: code }), { status: 503 })), error => error.learnerAction === expected)
})
