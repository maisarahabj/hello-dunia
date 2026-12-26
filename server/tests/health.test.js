import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseHealthBody } from '../src/activities/healthSource.js'
import { decodeHealthOutput, executeHealth } from '../src/activities/healthExecution.js'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { once } from 'node:events'

const output = '\nSystem.out.println("originalHealth=" + calculatedHealth);\nSystem.out.println("health=" + health);'
const body = (original = '60.5', from = 'double', to = 'int', cast = '(int) ') => `${from} calculatedHealth = ${original};\n${to} health = ${cast}calculatedHealth;${output}`

test('restricted grammar verifies real declarations, source conversion and supplied output provenance', () => {
  assert.equal(parseHealthBody(body()).cast, 'int')
  assert.equal(parseHealthBody('/* declarations */\n' + body('75', 'int', 'double', '')).cast, null)
  for (const attack of [body() + 'health = 61;', body().replace('(int) calculatedHealth', '60'), body().replace('"health=" + health', '"health=60"'), body() + 'System.setOut(null);', body() + '\rSystem.err.println("spoof");', body() + String.raw`// \u000a spoof`, body() + '} class Evil {}']) assert.throws(() => parseHealthBody(attack), undefined, attack)
  assert.throws(() => parseHealthBody('// double calculatedHealth = 60.5;\n' + output))
})

test('bridge rejects missing, duplicated, unknown, non-finite, out-of-range and forged values', () => {
  const declarations = parseHealthBody(body())
  assert.equal(decodeHealthOutput('originalHealth=60.5\nhealth=60\n', declarations).health, 60)
  for (const spoof of ['health=60\nhealth=60', 'originalHealth=60.5\nhealth=61', 'originalHealth=60.5\nhealth=NaN', 'originalHealth=60.5\nhealth=101', 'originalHealth=60.5\nhealth=60\nextra=1', 'originalHealth=60.5']) assert.throws(() => decodeHealthOutput(spoof, declarations))
})

test('missing casts reach the compiler and failed Java never changes the health state', async () => {
  let called = false
  const result = await executeHealth(body('60.5', 'double', 'int', ''), {}, { executeJava: async input => {
    called = true; assert.match(input.sourceCode, /int health = calculatedHealth/)
    return { status: { id: 6, description: 'Compilation Error' }, stderr: 'incompatible types' }
  } })
  assert.equal(called, true); assert.equal(result.gameState, null)
  const forged = await executeHealth(body().replace('"health=" + health', '"health=60"'), {}, { executeJava: async () => ({ status: { id: 3, description: 'Accepted' }, stdout: 'originalHealth=60.5\nhealth=60\n' }) })
  assert.ok(forged.sourceDiagnostic); assert.equal(forged.activityValidation.passed, false); assert.equal(forged.gameState, null)
})

test('health HTTP route requires authentication and accepts only the controlled main body', async t => {
  let received
  const config = executionConfig({ JUDGE0_API_KEY: 'test-only' })
  const server = createApp(config, { authenticate: async () => 'health-test-user', recordJavaResult: async () => ({ progress: { completed: false }, attemptId: 'fixture' }), executeHealth: async source => { received = source; return { status: { id: 3, description: 'Accepted' }, stderr: 'internal trace', compile_output: 'raw' } } })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const url = `http://127.0.0.1:${server.address().port}/api/activities/L3P2/executions`
  const options = value => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) })
  const accepted = await fetch(url, options({ mainBody: body() }))
  assert.equal(accepted.status, 200); assert.equal(received, body()); assert.doesNotMatch(await accepted.text(), /internal trace.*raw|compile_output/)
  for (const invalid of [{ sourceCode: body() }, { mainBody: body(), expected: 60 }, { mainBody: 5 }]) assert.equal((await fetch(url, options(invalid))).status, 400)
  const protectedServer = createApp(config)
  protectedServer.listen(0, '127.0.0.1'); await once(protectedServer, 'listening')
  t.after(() => new Promise(resolve => protectedServer.close(resolve)))
  assert.equal((await fetch(`http://127.0.0.1:${protectedServer.address().port}/api/activities/L3P2/executions`, options({ mainBody: body() }))).status, 401)
})

const hasJava = spawnSync('javac', ['-version']).status === 0
test('real Java compilation verifies all four missions, experiments and the intentional missing-cast error', { skip: !hasJava }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hello-dunia-health-'))
  const runner = async ({ sourceCode }) => {
    writeFileSync(join(dir, 'Main.java'), sourceCode)
    const compiled = spawnSync('javac', ['Main.java'], { cwd: dir, encoding: 'utf8', timeout: 15000 })
    if (compiled.status !== 0) return { status: { id: 6, description: 'Compilation Error' }, compile_output: compiled.stderr, stdout: null }
    const result = spawnSync('java', ['Main'], { cwd: dir, encoding: 'utf8', timeout: 15000 })
    return { status: { id: result.status === 0 ? 3 : 11, description: 'Java result' }, stdout: result.stdout, stderr: result.stderr }
  }
  try {
    const cases = [
      [body(), 'double_to_int', 60], [body('60.9'), 'truncation_not_rounding', 60],
      [body('45.5', 'double', 'float', '(float) '), 'double_to_float', 45.5],
      [body('75', 'int', 'double', ''), 'int_to_double', 75],
      [body('53.27', 'double', 'float', '(float) '), null, 53.27],
    ]
    for (const [source, mission, health] of cases) {
      const result = await executeHealth(source, {}, { executeJava: runner })
      assert.equal(result.bridgeError, null)
      assert.equal(result.gameState.health, health)
      assert.equal(result.activityValidation.missionId, mission)
    }
    const failed = await executeHealth(body('60.5', 'double', 'int', ''), {}, { executeJava: runner })
    assert.equal(failed.status.id, 6); assert.equal(failed.gameState, null)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
