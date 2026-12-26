import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { executeArithmetic } from '../src/activities/arithmeticExecution.js'
import { describeExecution } from '../src/diagnostics/executionFeedback.js'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { ensureActivityOpen, recordJavaResult } from '../src/services/learningProgress.js'
import { ExecutionError } from '../src/services/executionService.js'

const reference = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url), 'utf8'))
// The live L4P2 record; the reference snapshot predates its configuration.
const activity = JSON.parse(readFileSync(new URL('./fixtures/l4p2.json', import.meta.url), 'utf8'))
const starter = `${activity.starter_code}\n`
const solution = 'double newHealth = health + 1;\nint newCoins = coins - 1;'
const hasJava = spawnSync('javac', ['-version']).status === 0

function realRunner() {
  const dir = mkdtempSync(join(tmpdir(), 'hello-dunia-arithmetic-'))
  const executeJava = async ({ sourceCode }) => {
    writeFileSync(join(dir, 'Main.java'), sourceCode)
    const compiled = spawnSync('javac', ['Main.java'], { cwd: dir, encoding: 'utf8' })
    if (compiled.status !== 0) return { status: { id: 6, description: 'Compilation Error' }, compile_output: compiled.stderr, stderr: null, stdout: null }
    const run = spawnSync('java', ['Main'], { cwd: dir, encoding: 'utf8' })
    return { status: { id: run.status === 0 ? 3 : 11, description: 'Java result' }, stdout: run.stdout, stderr: run.stderr || null, compile_output: null }
  }
  return { run: code => executeArithmetic(starter + code, activity, {}, { executeJava }), close: () => rmSync(dir, { recursive: true, force: true }) }
}

test('L4P2 grades real Java by value, type and origin', { skip: !hasJava }, async t => {
  const { run, close } = realRunner(); t.after(close)
  const passing = [solution, 'double newHealth = 1 + health;\nint newCoins = (coins - 1);', 'double extra = 1;\ndouble newHealth = health + extra;\nint newCoins = coins - 1;\nSystem.out.println("Health: " + newHealth);', '/* int newCoins = 7; */ double newHealth = (health + 2) - 1; int newCoins = (int) coins - 1;']
  for (const code of passing) {
    const result = await run(code)
    assert.deepEqual(result.activityValidation.completedSteps, ['newHealth', 'newCoins']);
    assert.equal(result.bridgeError, null, code); assert.equal(result.activityValidation.passed, true, code)
    assert.deepEqual(result.gameState, { health: 2.5, coins: 8, newHealth: 3.5, newCoins: 7 })
  }
  assert.equal((await run(passing[2])).stdout, 'Health: 3.5\n')

  // Right numbers that were not calculated from the player's stats.
  for (const code of ['double newHealth = 3.5;\nint newCoins = 7;', 'double newHealth = 2.5 + 1;\nint newCoins = 8 - 1;', 'double newHealth = health * 0 + 3.5;\nint newCoins = coins - 1;', 'double newHealth = health - health + 3.5;\nint newCoins = coins - 1;', 'double h = health;\ndouble newHealth = health + 3.5 - h;\nint newCoins = coins - 1;', 'double newHealth = health - -1;\nint newCoins = coins + -1;', 'double newHealth = health + 1;\nnewHealth = 3.5;\nint newCoins = coins - 1;', 'double newHealth = 3.5; // health + 1\nint newCoins = coins - 1;']) {
    const result = await run(code)
    assert.equal(result.activityValidation.passed, false, code)
    assert.equal(result.gameState.newHealth, 3.5, 'valid values still reach the game')
  }
  const changed = await run('health = health + 0;\n' + solution)
  assert.equal(changed.activityValidation.passed, false); assert.match(changed.activityValidation.messages[0], /starting value of health was changed/)

  const partial = await run('double newHealth = health + 1;\nint newCoins = coins - 3;')
  assert.deepEqual(partial.activityValidation.completedSteps, ['newHealth'])
  assert.deepEqual(changed.activityValidation.completedSteps, [])
  const wrong = await run('double newHealth = health + 2;\nint newCoins = coins - 3;')
  assert.equal(wrong.activityValidation.passed, false); assert.equal(wrong.gameState.newCoins, 5)
  assert.deepEqual(wrong.activityValidation.checks.map(check => check.kind), ['value', 'value'])
})

test('L4P2 experiments, wrong types and unsafe values', { skip: !hasJava }, async t => {
  const { run, close } = realRunner(); t.after(close)
  const explore = await run('double newHealth = (health + 1.5) * 2 / 3;\nint newCoins = coins * 2 % 5;')
  assert.ok(Math.abs(explore.gameState.newHealth - 8 / 3) < 1e-12); assert.equal(explore.gameState.newCoins, 1)

  const type = await run('double newHealth = health + 1;\ndouble newCoins = coins - 1;')
  assert.equal(type.gameState, null); assert.match(type.activityValidation.messages[0], /data type you chose for newCoins/)
  const lossy = await run('int newHealth = health + 1;\nint newCoins = coins - 1;')
  assert.equal(lossy.status.id, 6); assert.deepEqual(describeExecution(lossy, lossy.sourceMap).diagnostics.map(item => [item.errorCode, item.line]), [['LOSSY_CONVERSION', 5]]); assert.equal(lossy.gameState, null)

  for (const [code, message] of [['double newHealth = health - 5;\nint newCoins = coins - 1;', /cannot have negative health/], ['double newHealth = health + 1;\nint newCoins = coins - 9;', /cannot have negative coins/], ['double newHealth = health / 0;\nint newCoins = coins - 1;', /division by zero/]]) {
    const result = await run(code)
    assert.match(result.bridgeError, message); assert.equal(result.gameState, null); assert.equal(result.activityValidation.passed, false)
  }
  const crash = await run('double newHealth = health + 1;\nint newCoins = coins / 0;')
  assert.equal(crash.status.id, 11); assert.deepEqual(describeExecution(crash, crash.sourceMap).diagnostics.map(item => [item.errorCode, item.line]), [['DIVISION_BY_ZERO', 6]]); assert.equal(crash.gameState, null)
})

test('L4P2 missing declarations and syntax errors come from a real, uninstrumented run', { skip: !hasJava }, async t => {
  const { run, close } = realRunner(); t.after(close)
  const missing = await run('double newHealth = health + 1;')
  assert.equal(missing.status.id, 3); assert.match(missing.sourceDiagnostic.message, /does not create newCoins/); assert.equal(missing.activityValidation.passed, false)
  const semicolon = await run('double newHealth = health + 1\nint newCoins = coins - 1;')
  assert.equal(semicolon.status.id, 6); assert.deepEqual(describeExecution(semicolon, semicolon.sourceMap).diagnostics.map(item => [item.errorCode, item.line]), [['MISSING_SEMICOLON', 5]]); assert.equal(semicolon.sourceDiagnostic.line, 5)
  for (const attack of ['__Hd.state(2.5, 8, 3.5, 7);', '} static class Evil {', String.raw`// \u000a int x = 1;`, 'System.setOut(null);']) {
    const result = await run(`${solution}\n${attack}`)
    assert.equal(result.gameState, null, attack); assert.equal(result.activityValidation.passed, false, attack)
  }
})

test('L4P2 route checks access first, saves runs, and keeps completion after later failures', async t => {
  const config = { ...executionConfig({}), perUser: 60, progressSecret: 'a'.repeat(64) }
  const progress = [...['L4P101', 'L4P102', 'L4P103'].map(activity_id => ({ activity_id, status: 'completed' })), { activity_id: 'L4P2', status: 'unlocked' }]
  const attempts = []; let runs = 0; let locked = false; let offline = false
  const db = async (path, body) => {
    if (path.startsWith('activities?')) return [activity]
    if (path.startsWith('learnerprogress?')) return structuredClone(progress)
    if (offline) throw new ExecutionError('progress-unavailable', 503)
    const proof = JSON.parse(body.proof); const own = progress.at(-1)
    attempts.push(proof.attempt)
    if (proof.passed) own.status = 'completed'
    own.learning_evidence = { version: proof.version + 1, events: proof.events, verified: proof.passed || own.learning_evidence?.verified === true }
    return { saved: true }
  }
  const server = createApp(config, {
    authenticate: async () => 'learner',
    openActivity: async () => { if (locked) throw new ExecutionError('activity-locked', 403); return activity },
    executeArithmetic: async (source, loaded) => { runs++; assert.equal(loaded, activity); return { status: { id: source === 'broken' ? 6 : 3 }, activityValidation: { passed: source === 'good' }, bridgeError: null } },
    recordJavaResult: (id, result, user, auth, settings) => recordJavaResult(id, result, user, auth, settings, { db }),
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close())
  const post = mainBody => fetch(`http://127.0.0.1:${server.address().port}/api/activities/L4P2/executions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mainBody }) })
  const completed = async source => (await (await post(source)).json()).learningProgress.completed
  assert.equal(await completed('wrong'), false)
  assert.equal(await completed('good'), true)
  assert.equal(await completed('broken'), true); assert.equal(await completed('wrong'), true)
  assert.deepEqual(attempts.map(item => [item.status, item.passed]), [['success', false], ['success', true], ['compile_error', false], ['success', false]])
  offline = true
  const unsaved = await post('good'); assert.equal(unsaved.status, 200); assert.equal((await unsaved.json()).progressError, 'progress-unavailable')
  locked = true
  assert.equal((await post('good')).status, 403); assert.equal(runs, 5)
})

test('Booleans needs L4P2, and L4P2 needs all three operator activities', () => {
  const done = ids => ids.map(activity_id => ({ activity_id, status: 'completed' }))
  const booleans = { ...reference.find(item => item.activity_id === 'L5P1'), prerequisite_activity_id: 'L4P2' }
  assert.throws(() => ensureActivityOpen(activity, done(['L4P103'])), { code: 'activity-locked' })
  ensureActivityOpen(activity, done(['L4P101', 'L4P102', 'L4P103']))
  assert.throws(() => ensureActivityOpen(booleans, done(['L4P103'])), { code: 'activity-locked' })
  ensureActivityOpen(booleans, done(['L4P2']))
})
