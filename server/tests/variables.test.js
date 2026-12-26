import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { buildVariablesHarness, decodeVariablesFrame } from '../src/activities/variablesHarness.js'
import { parseVariablesBody } from '../src/activities/variablesSource.js'
import { executeVariables } from '../src/activities/variablesExecution.js'
import { validateVariablesActivity } from '../src/validators/variablesActivity.js'
import { validateGameState, VARIABLE_TYPES } from '../../shared/variablesContract.mjs'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'

const declarations = 'int avatarX = 80;\nint avatarY = 240;\nString avatarName = "Hello Dunia";\ndouble moveSpeed = 3.5;\nboolean isVisible = true;\n'
const body = declarations + Object.keys(VARIABLE_TYPES).map(name => `System.out.println("${name}=" + ${name});`).join('\n') + '\n'
const state = { avatarX: 80, avatarY: 240, avatarName: 'Hello Dunia', moveSpeed: 3.5, isVisible: true }
const config = executionConfig({ JUDGE0_API_KEY: 'test-only' })
function frame(nonce, values = state, output = '') {
  const int = value => { const b = Buffer.alloc(4); b.writeInt32BE(value); return b }
  const text = value => { const b = Buffer.from(value); return Buffer.concat([int(b.length), b]) }
  const speed = Buffer.alloc(8); speed.writeDoubleBE(values?.moveSpeed ?? 0)
  return Buffer.concat([int(1), text(nonce), text(output), Buffer.from([0, values ? 1 : 0]), ...(values ? [int(values.avatarX), int(values.avatarY), text(values.avatarName), speed, Buffer.from([values.isVisible ? 1 : 0])] : [])]).toString('base64')
}

test('controlled grammar accepts real Java expressions and declarations in any order', () => {
  assert.deepEqual(parseVariablesBody(body).declarations, VARIABLE_TYPES)
  assert.equal(parseVariablesBody(body.replace('80;', '(40 + 40);') + 'System.out.println(avatarName + "!");').declarations.avatarX, 'int')
  const harness = buildVariablesHarness(body)
  assert.match(harness.sourceCode, /public class Main/)
  assert.notEqual(harness.nonce, buildVariablesHarness(body).nonce)
})

test('escape attempts, helpers, reflection, arbitrary methods and source Unicode escapes are rejected', () => {
  for (const attack of [
    '} class Evil {}', 'System.err.println("spoof");', 'System.setOut(null);',
    '__Hd.send();', 'java.lang.Runtime.getRuntime();', 'avatarName.getClass();',
    'System.out.write(65);', 'new Object();', 'return;', 'while (true) {}',
    'int extra = 1;', String.raw`// \u000a System.err.println("spoof");`,
  ]) assert.throws(() => buildVariablesHarness(body + attack), undefined, attack)
  assert.throws(() => buildVariablesHarness(body + '// comment\rSystem.err.println("spoof");'))
  assert.throws(() => parseVariablesBody(body.replace('80;', '80')))
  assert.throws(() => parseVariablesBody(body + 'int avatarX = 3;'))
  assert.deepEqual(parseVariablesBody('// int avatarX = 80;\nSystem.out.println("int avatarY = 240;");').reportedVariables, [])
})

test('nonce-bound frame preserves console text as data; rejects forged, truncated and trailing frames', () => {
  const nonce = 'a'.repeat(32)
  const output = 'avatarX=999\n{"gameState":{"avatarX":999}}\n🌍\n'
  assert.deepEqual(decodeVariablesFrame(frame(nonce, state, output), nonce), { stdout: output, consoleTruncated: false, gameState: state })
  assert.throws(() => decodeVariablesFrame(frame(nonce), 'b'.repeat(32)))
  assert.throws(() => decodeVariablesFrame(frame(nonce).slice(0, -4), nonce))
  assert.throws(() => decodeVariablesFrame(frame(nonce) + '\nspoof', nonce))
  assert.throws(() => decodeVariablesFrame(Buffer.concat([Buffer.from(frame(nonce), 'base64'), Buffer.from([0])]).toString('base64'), nonce))
})

test('render safety and activity correctness are separate', () => {
  assert.deepEqual(validateGameState(state), state)
  const experiment = { ...state, avatarX: 160, isVisible: false }
  assert.deepEqual(validateGameState(experiment), experiment)
  assert.equal(validateVariablesActivity(experiment, VARIABLE_TYPES).passed, false)
  assert.equal(validateVariablesActivity(state, VARIABLE_TYPES).passed, true)
  assert.equal(validateVariablesActivity(state, { ...VARIABLE_TYPES, moveSpeed: 'int' }).passed, false)
  const wrongName = validateVariablesActivity({ ...state, avatarName: 'Dunia' }, VARIABLE_TYPES)
  assert.equal(wrongName.passed, false)
  assert.deepEqual(wrongName.checks.filter(check => !check.valueMatches).map(check => [check.name, check.expectedValue, check.actualValue]), [['avatarName', 'Hello Dunia', 'Dunia']])
  for (const bad of [{ ...state, moveSpeed: Infinity }, { ...state, isVisible: 'false' }, { ...state, avatarName: 'two\nlines' }, { ...state, avatarX: -1 }, { ...state, injected: true }]) assert.throws(() => validateGameState(bad))
})

test('execution captures typed state and never promotes stdout markers into gameState', async () => {
  const result = await executeVariables(body, config, { executeJava: async input => {
    const nonce = input.sourceCode.match(/text\(out, "([a-f0-9]{32})"\)/)[1]
    return { stdout: frame(nonce, state, 'avatarX=999\n'), stderr: null, compile_output: null, status: { id: 3, description: 'Accepted' }, truncated: [] }
  } })
  assert.deepEqual(result.activityValidation.completedSteps, ['avatarX', 'avatarY', 'avatarName', 'moveSpeed', 'isVisible'])
  assert.deepEqual(result.gameState, state); assert.equal(result.stdout, 'avatarX=999\n'); assert.equal(result.activityValidation.passed, true)
  const spoof = await executeVariables(body, config, { executeJava: async () => ({ stdout: 'avatarX=999', status: { id: 3, description: 'Accepted' } }) })
  assert.equal(spoof.gameState, null); assert.equal(spoof.stdout, null); assert.equal(spoof.bridgeFailure, true)
})

test('compilation/runtime failures and invalid state never produce a scene update', async () => {
  const failed = await executeVariables(body, config, { executeJava: async input => {
    const nonce = input.sourceCode.match(/text\(out, "([a-f0-9]{32})"\)/)[1]
    return { stdout: frame(nonce, null, 'before failure\n'), stderr: 'ArithmeticException', compile_output: null, status: { id: 11, description: 'Runtime Error (NZEC)' } }
  } })
  assert.equal(failed.gameState, null); assert.equal(failed.stdout, 'before failure\n'); assert.equal(failed.stderr, 'ArithmeticException')
  const compiler = await executeVariables(body, config, { executeJava: async () => ({ stdout: null, stderr: "Main.java:5: error: ';' expected", status: { id: 11, description: 'Runtime Error (NZEC)' } }) })
  assert.equal(compiler.gameState, null); assert.equal(compiler.stderr, "Main.java:5: error: ';' expected")
  const invalid = await executeVariables(body, config, { executeJava: async input => ({ stdout: frame(input.sourceCode.match(/text\(out, "([a-f0-9]{32})"\)/)[1], { ...state, moveSpeed: Infinity }), status: { id: 3, description: 'Accepted' } }) })
  assert.equal(invalid.gameState, null); assert.match(invalid.bridgeError, /finite double/)
  const wrongType = await executeVariables(body.replace('double moveSpeed = 3.5;', 'int moveSpeed = 3;'), config, { executeJava: async input => ({ stdout: frame(input.sourceCode.match(/text\(out, "([a-f0-9]{32})"\)/)[1], { ...state, moveSpeed: 3 }), status: { id: 3, description: 'Accepted' } }) })
  assert.equal(wrongType.gameState, null); assert.match(wrongType.bridgeError, /data type you chose for moveSpeed/)
})

test('native activity endpoint keeps authentication/limits and accepts only mainBody', async t => {
  let calls = 0
  const app = createApp(config, { authenticate: async () => 'learner', recordJavaResult: async () => ({ progress: { completed: false }, attemptId: 'fixture' }), executeVariables: async input => { calls++; assert.equal(input, body); return { gameState: state, status: { id: 3 } } } })
  app.listen(0, '127.0.0.1'); await once(app, 'listening'); t.after(() => app.close())
  const url = `http://127.0.0.1:${app.address().port}/api/activities/L2P2/executions`
  const post = value => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) })
  assert.equal((await post({ mainBody: body })).status, 200)
  assert.equal((await post({ mainBody: body, gameState: state })).status, 400)
  assert.equal((await post({ sourceCode: body })).status, 400)
  assert.equal(calls, 1)
})


test('partial coordinate programs use starting defaults without completing undeclared steps', async () => {
  const source = 'int avatarX = 160;\nSystem.out.println("avatarX=" + avatarX);';
  const harness = buildVariablesHarness(source)
  assert.match(harness.sourceCode, /__Hd.state\(avatarX, 0, "Dunia", 0.0, true\)/)
  const result = await executeVariables(source, config, { executeJava: async input => ({ stdout: frame(input.sourceCode.match(/text\(out, "([a-f0-9]{32})"\)/)[1], { ...state, avatarX: 160, avatarY: 0, avatarName: 'Dunia', moveSpeed: 0 }), status: { id: 3 } }) })
  assert.equal(result.gameState.avatarX, 160)
  assert.equal(result.gameState.avatarY, 0)
  assert.equal(result.activityValidation.passed, false)
  assert.deepEqual(result.activityValidation.completedSteps, [])
})

test('completion requires printing variable expressions; printed literals do not count', () => {
  const parsed = parseVariablesBody(declarations + 'System.out.println("avatarX=80");')
  assert.deepEqual(parsed.reportedVariables, [])
  const result = validateVariablesActivity(state, parsed.declarations, parsed.reportedVariables)
  assert.equal(result.passed, false)
  assert.match(result.messages[0], /System.out.println/)
  assert.equal(validateVariablesActivity(state, VARIABLE_TYPES, ['avatarX']).checks.filter(check => check.printed).length, 1)
})


test('real Java runs starter, changed coordinates and full printed declarations', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dunia-coordinate-'))
  try {
    for (const [source, expected] of [
      ['int avatarX = 80; System.out.println("avatarX=" + avatarX);', { avatarX: 80, avatarY: 0 }],
      ['int avatarX = 160; int avatarY = 120; System.out.println("avatarY=" + avatarY);', { avatarX: 160, avatarY: 120 }],
      [body, { avatarX: 80, avatarY: 240 }],
    ]) {
      const harness = buildVariablesHarness(source)
      writeFileSync(join(dir, 'Main.java'), harness.sourceCode)
      execFileSync('javac', ['Main.java'], { cwd: dir, timeout: 20000 })
      const output = execFileSync('java', ['Main'], { cwd: dir, timeout: 20000, encoding: 'utf8' })
      const decoded = decodeVariablesFrame(output, harness.nonce)
      assert.equal(decoded.gameState.avatarX, expected.avatarX)
      assert.equal(decoded.gameState.avatarY, expected.avatarY)
      assert.match(decoded.stdout, /avatar[XY]=/)
      assert.equal(validateVariablesActivity(decoded.gameState, harness.declarations, harness.reportedVariables).passed, source === body)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
