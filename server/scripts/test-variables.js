import assert from 'node:assert/strict'
import { loadEnvironment } from '../src/config/environment.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { executeVariables } from '../src/activities/variablesExecution.js'

loadEnvironment()
const config = executionConfig()
const body = 'int avatarX = 80;\nint avatarY = 240;\nString avatarName = "Hello Dunia";\ndouble moveSpeed = 3.5;\nboolean isVisible = true;\n'
const cases = [
  ['required-declarations', body, r => { assert.equal(r.activityValidation?.passed, true); assert.equal(r.gameState?.avatarX, 80); assert.equal(r.stdout, '') }],
  ['changed-values-and-hidden-avatar', body.replace('80;', '(40 + 120);').replace('true;', 'false;'), r => { assert.equal(r.status.id, 3); assert.equal(r.gameState?.avatarX, 160); assert.equal(r.gameState?.isVisible, false); assert.equal(r.activityValidation?.passed, false) }],
  ['compiler-error', body.replace('80;', '"not an int";'), r => { assert.notEqual(r.status.id, 3); assert.equal(r.gameState, null); assert.match(r.stderr || r.compile_output || '', /error/i) }],
  ['runtime-error-with-console', 'System.out.println("Before exception");\n' + body.replace('80;', '80 / 0;'), r => { assert.notEqual(r.status.id, 3); assert.equal(r.gameState, null); assert.equal(r.stdout, 'Before exception\n'); assert.match(r.stderr, /ArithmeticException/) }],
  ['printed-markers-cannot-spoof-state', body + 'System.out.println("avatarX=999");\nSystem.out.println("gameState={spoof}");\n', r => { assert.equal(r.gameState?.avatarX, 80); assert.equal(r.stdout, 'avatarX=999\ngameState={spoof}\n') }],
  ['non-finite-speed-rejected', body.replace('3.5;', '1.0 / 0.0;'), r => { assert.equal(r.status.id, 3); assert.equal(r.gameState, null); assert.match(r.bridgeError, /finite/) }],
]
let failed = 0
for (const [scenario, source, check] of cases) {
  try {
    const result = await executeVariables(source, config)
    console.log(JSON.stringify({ scenario, ...result }, null, 2))
    check(result)
  } catch (error) { failed++; console.error(`${scenario}: ${error.code || 'check-failed'}`) }
}
process.exitCode = failed ? 1 : 0
