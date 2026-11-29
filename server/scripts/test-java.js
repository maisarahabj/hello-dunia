import assert from 'node:assert/strict'
import { loadEnvironment } from '../src/config/environment.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { executeJava } from '../src/services/executionService.js'

loadEnvironment()
const config = executionConfig()
if (!config.apiKey && config.provider === 'onlinecompiler') {
  console.error('API key is missing from the saved server/.env.local. No submissions sent.')
  process.exit(1)
}
const cases = [
  { name: 'valid-output', code: 'System.out.println("Ready Player One."); System.out.println("Hello Dunia.");', check: r => { assert.equal(r.status.id, 3); assert.equal(r.stdout, 'Ready Player One.\nHello Dunia.\n') } },
  { name: 'syntax-error', code: 'System.out.println("Hello Dunia.")', check: r => { assert.notEqual(r.status.id, 3); assert.match((r.stderr || '') + (r.compile_output || ''), /expected|error/i) } },
  { name: 'runtime-exception', code: 'int divisor = 0; System.out.println(10 / divisor);', check: r => { assert.notEqual(r.status.id, 3); assert.match(r.stderr || '', /ArithmeticException/) } },
  { name: 'time-limit', code: 'while (true) { Thread.onSpinWait(); }', check: r => assert.equal(r.status.id, 5) },
]
let failures = 0
for (const test of cases) {
  try {
    const result = await executeJava({ sourceCode: `public class Main { public static void main(String[] args) { ${test.code} } }`, stdin: '' }, config)
    console.log(JSON.stringify({ scenario: test.name, ...result }, null, 2))
    test.check(result)
  } catch (error) {
    failures++
    console.error(`${test.name}: ${error.code || 'assertion-failed'}`)
  }
}
process.exitCode = failures ? 1 : 0
