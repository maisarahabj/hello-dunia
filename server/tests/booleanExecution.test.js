import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { executeBooleans, decodeBooleanFrame } from '../src/activities/booleanExecution.js'
import { describeExecution } from '../src/diagnostics/executionFeedback.js'

const activity = JSON.parse(readFileSync(new URL('./fixtures/l5p2.json', import.meta.url)))
const hasJava = spawnSync('javac', ['-version']).status === 0
function runner() {
  const dir = mkdtempSync(join(tmpdir(), 'hello-dunia-booleans-'))
  const executeJava = async ({ sourceCode }) => {
    writeFileSync(join(dir, 'Main.java'), sourceCode)
    const compiled = spawnSync('javac', ['Main.java'], { cwd: dir, encoding: 'utf8', timeout: 15000 })
    if (compiled.status !== 0) return { status: { id: 6, description: 'Compilation Error' }, compile_output: compiled.stderr, stdout: null, stderr: null }
    const run = spawnSync('java', ['Main'], { cwd: dir, encoding: 'utf8', timeout: 5000 })
    return { status: { id: run.status === 0 ? 3 : 11, description: 'Java result' }, stdout: run.stdout, stderr: run.stderr || null }
  }
  return { run: source => executeBooleans(source, activity, {}, { executeJava }), close: () => rmSync(dir, { recursive: true, force: true }) }
}
test('L5P2 runs all eight combinations in real Java and grades effective runtime values', { skip: !hasJava }, async t => {
  const fixture = runner(); t.after(fixture.close)
  for (const hasWeapon of [false, true]) for (const isAlive of [false, true]) for (const isSitting of [false, true]) {
    const r = await fixture.run(`boolean hasWeapon=${hasWeapon}; boolean isAlive=${isAlive}; boolean isSitting=${isSitting};`)
    assert.equal(r.status.id, 3); assert.equal(r.bridgeError, null)
    assert.deepEqual(r.gameState, { hasWeapon, isAlive, isSitting })
    assert.equal(r.activityValidation.passed, hasWeapon && isAlive && !isSitting)
  }
})
test('optional defaults, reassignments, boolean expressions and shadow-like text are compiler analysed', { skip: !hasJava }, async t => {
  const fixture = runner(); t.after(fixture.close)
  for (const source of ['boolean hasWeapon=true;', 'var hasWeapon=true;', 'boolean hasWeapon=false; hasWeapon=!hasWeapon;', 'boolean hasWeapon; hasWeapon=3<4;', 'boolean hasWeapon=true; // boolean isAlive=false;\nSystem.out.println("boolean isSitting=true;");']) {
    const r = await fixture.run(source)
    assert.deepEqual(r.gameState, { hasWeapon: true, isAlive: true, isSitting: false })
    assert.equal(r.activityValidation.passed, true)
  }
  const optional = await fixture.run('boolean hasWeapon=true; boolean isAlive=false; isAlive=true; boolean isSitting=true; isSitting=false;')
  assert.deepEqual(optional.gameState, { hasWeapon: true, isAlive: true, isSitting: false })
  const falseAgain = await fixture.run('boolean hasWeapon=true; hasWeapon=false;')
  assert.equal(falseAgain.activityValidation.passed, false); assert.equal(falseAgain.gameState.hasWeapon, false)
})
test('wrong primitive types, missing variables and compiler/runtime failures never return canvas state', { skip: !hasJava }, async t => {
  const fixture = runner(); t.after(fixture.close)
  for (const source of ['String hasWeapon="true";', 'Boolean hasWeapon=true;', 'boolean hasWeapon=true; int isAlive=1;', 'boolean hasWeapon=true; String isSitting="false";', 'System.out.println("boolean hasWeapon=true;");']) {
    const r = await fixture.run(source)
    assert.equal(r.gameState, null); assert.equal(r.activityValidation.passed, false)
  }
  const syntax = await fixture.run('boolean hasWeapon=true')
  assert.equal(describeExecution(syntax, syntax.sourceMap).outcome, 'compilation_error'); assert.equal(syntax.gameState, null)
  const mismatch = await fixture.run('boolean hasWeapon="true";')
  assert.equal(describeExecution(mismatch, mismatch.sourceMap).outcome, 'compilation_error')
  const runtime = await fixture.run('boolean hasWeapon=true; int zero=0; int value=1/zero;')
  assert.equal(describeExecution(runtime, runtime.sourceMap).outcome, 'runtime_error'); assert.equal(runtime.gameState, null)
  const explicit = await fixture.run('boolean hasWeapon=true; if(hasWeapon) throw new RuntimeException("test");')
  assert.equal(describeExecution(explicit, explicit.sourceMap).outcome, 'runtime_error'); assert.equal(explicit.gameState, null)
  const scoped = await fixture.run('boolean hasWeapon=true; {boolean isAlive=false;}')
  assert.equal(scoped.gameState, null)
})
test('boolean frames reject absent, malformed and unrelated payloads', () => {
  const nonce = '0'.repeat(32)
  for (const value of [null, 'true', Buffer.alloc(37).toString('base64'), Buffer.from(nonce+'\x01\x02\x00\x00\x00').toString('base64')]) assert.throws(() => decodeBooleanFrame(value, nonce))
})
