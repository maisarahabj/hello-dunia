import test from 'node:test'
import assert from 'node:assert/strict'
import { executeOutput, validateOutputActivity } from '../src/activities/outputExecution.js'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { once } from 'node:events'

test('L1P2 requires the exact two output lines from a successful, untruncated run', () => {
  const result = { status: { id: 3 }, stdout: 'Ready Player One\nHello Dunia\n' }
  assert.equal(validateOutputActivity(result).passed, true)
  assert.equal(validateOutputActivity({ ...result, stdout: 'Ready Player One\r\nHello Dunia\r\n' }).passed, true)
  for (const stdout of ['Ready Player One.\nHello Dunia\n', 'Hello Dunia\nReady Player One\n', 'Ready Player One\nHello Dunia\nextra\n', 'Ready Player One\nHello Dunia\n\n', null]) assert.equal(validateOutputActivity({ ...result, stdout }).passed, false)
  assert.equal(validateOutputActivity({ ...result, status: { id: 6 } }).passed, false)
  assert.equal(validateOutputActivity({ ...result, truncated: ['stdout'] }).passed, false)
})

test('L1P2 returns completion validation alongside unchanged compiler output', async () => {
  const source = 'public class Main {}'
  const raw = { status: { id: 3 }, stdout: 'Ready Player One\nHello Dunia\n' }
  const result = await executeOutput({ sourceCode: source }, {}, { executeJava: async input => { assert.equal(input.sourceCode, source); return raw } })
  assert.equal(result.activityValidation.passed, true)
  assert.equal(result.stdout, raw.stdout)
})

test('L1P2 HTTP route dispatches authenticated full-source requests to its task validator', async t => {
  const server = createApp(executionConfig({ JUDGE0_API_KEY: 'test-only' }), {
    authenticate: async () => 'output-test-user',
    executeOutput: async input => { assert.equal(input.sourceCode, 'public class Main {}'); return { status: { id: 3 }, activityValidation: { passed: true } } },
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/activities/L1P2/executions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceCode: 'public class Main {}' }) })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).activityValidation.passed, true)
})
