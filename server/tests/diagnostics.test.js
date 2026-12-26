import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compilationDiagnostics } from '../src/diagnostics/javaDiagnostics.js'
import { describeExecution, executionRecord, learnerResponse } from '../src/diagnostics/executionFeedback.js'
import { mapLocation, wholeSource, wrapSource } from '../src/diagnostics/sourceMap.js'
import { recordJavaResult } from '../src/services/learningProgress.js'

const hasJava = spawnSync('javac', ['-version']).status === 0
const exec = (command, args, cwd) => new Promise(resolve => execFile(command, args, { cwd, timeout: 20000 }, (error, stdout, stderr) => resolve({ ok: !error, stdout, stderr })))
async function runJava(sourceCode) {
  const dir = await mkdtemp(join(tmpdir(), 'hello-dunia-diagnostics-'))
  try {
    await writeFile(join(dir, 'Main.java'), sourceCode)
    const compiled = await exec('javac', ['Main.java'], dir)
    if (!compiled.ok) return { status: { id: 6 }, compile_output: compiled.stderr, stdout: null, stderr: null }
    const run = await exec('java', ['-Xss512k', '-Xmx64m', 'Main'], dir)
    return { status: { id: run.ok ? 3 : 11 }, stdout: run.stdout, stderr: run.stderr || null }
  } finally { await rm(dir, { recursive: true, force: true }) }
}
const inMain = code => wrapSource('// generated\npublic class Main {\n  public static void main(String[] args) {\n', code, '\n  }\n}\n')
const whole = code => ({ sourceCode: code, sourceMap: wholeSource(code) })

// [topic, code, outcome, [[errorCode, learner line], ...]]
const snippets = [
  ['output', 'System.out.println("Hi");\nSystem.out.printn("Hi");', [['UNKNOWN_NAME', 2]]],
  ['output', 'System.out.println("Hi);', [['UNCLOSED_STRING', 1]]],
  ['output', 'System.out.println("Hi";', [['MISSING_PARENTHESIS', 1]]],
  ['output', 'system.out.println("Hi");', [['UNKNOWN_PACKAGE', 1]]],
  ['variables', 'double health = 2.5;\nint coins = 8;\n\ndouble newHealth = 2.5;\nint newCoins = 8', [['MISSING_SEMICOLON', 5]]],
  ['variables', 'int a = 1;\nint a = 2;', [['DUPLICATE_VARIABLE', 2]]],
  ['variables', 'int a;\nSystem.out.println(a);', [['UNINITIALISED_VARIABLE', 2]]],
  ['variables', 'int a = "one";', [['TYPE_CONVERSION', 1]]],
  ['variables', 'int a = 2.5;', [['LOSSY_CONVERSION', 1]]],
  ['variables', 'final int a = 1;\na = 2;', [['FINAL_VARIABLE', 2]]],
  ['variables', "char a = 'ab';", [['UNCLOSED_CHARACTER', 1]]],
  ['variables', 'String a = \u201cHi\u201d;', [['SMART_QUOTE', 1]]],
  ['variables', 'int a = 99999999999;', [['INVALID_NUMBER', 1]]],
  ['strings', 'String a = "x";\nint n = a.size();', [['UNKNOWN_NAME', 2]]],
  ['strings', 'int a = 5;\nSystem.out.println(a.length());', [['NOT_AN_OBJECT', 2]]],
  ['arithmetic', 'int a = 1 + ;', [['ILLEGAL_START_EXPRESSION', 1]]],
  ['arithmetic', 'int a = 1;\na + 1;', [['NOT_A_STATEMENT', 2]]],
  ['arithmetic', 'boolean a = true;\nint b = a - 1;', [['BAD_OPERANDS', 2]]],
  ['logical', 'int a = 1;\nboolean b = a && true;', [['BAD_OPERANDS', 2]]],
  ['conditional', 'int a = 1;\nif (a = 1) { }', [['TYPE_CONVERSION', 2]]],
  ['conditional', 'int a = 1;\nif (a > 0) {\n}\n}\nelse { }', null],
  ['switch', 'int a = 1;\nswitch (a) {\n case 1: break;\n case 1: break;\n}', [['DUPLICATE_CASE', 4]]],
  ['loops', 'for (int i = 0; i < 3; i++) { }\nbreak;', [['OUTSIDE_LOOP', 2]]],
  ['loops', 'while (true) { }\nint a = 1;', [['UNREACHABLE', 2]]],
  ['arrays', 'int a = 1;\nint b = a[0];', [['NOT_AN_ARRAY', 2]]],
  ['multiple', 'int a = "x";\nint b = c;\nint d = c;', [['TYPE_CONVERSION', 1], ['UNKNOWN_NAME', 2], ['UNKNOWN_NAME', 3]]],
]
const classes = [
  ['methods', 'public class Main {\n  static int twice(int n) {\n  }\n  public static void main(String[] a) { twice("x", 1); }\n}', [['ARGUMENT_MISMATCH', 4]]],
  ['methods', 'public class Main {\n  static int twice(int n) {\n  }\n  public static void main(String[] a) { }\n}', [['MISSING_RETURN', 3]]],
  ['objects', 'class Dog { private String name; Dog(String n) { name = n; } }\npublic class Main {\n  public static void main(String[] a) {\n    Dog d = new Dog();\n  }\n}', [['ARGUMENT_MISMATCH', 4]]],
  ['objects', 'class Dog { private String name; }\npublic class Main {\n  int n;\n  public static void main(String[] a) {\n    System.out.println(new Dog().name);\n    n = 2;\n  }\n}', [['PRIVATE_ACCESS', 5], ['STATIC_CONTEXT', 6]]],
  ['blocks', 'public class Main {\n  public static void main(String[] a) {\n    int b = 1;\n', [['END_OF_FILE', 3]]],
]
const runtime = [
  ['int[] a = new int[2];\nSystem.out.println("before");\na[5] = 1;', 'runtime_error', 'ARRAY_INDEX', 3],
  ['int zero = 0;\nint a = 1 / zero;', 'runtime_error', 'DIVISION_BY_ZERO', 2],
  ['String a = null;\na.length();', 'runtime_error', 'NULL_REFERENCE', 2],
  ['int a = Integer.parseInt("cat");', 'runtime_error', 'NUMBER_FORMAT', 1],
  ['int n = -1;\nint[] a = new int[n];', 'runtime_error', 'NEGATIVE_ARRAY_SIZE', 2],
  ['String a = "cat";\na.charAt(9);', 'runtime_error', 'TEXT_INDEX', 2],
  ['int[] a = new int[Integer.MAX_VALUE];', 'execution_limit', 'OUT_OF_MEMORY', 1],
  ['throw new IllegalStateException("Main.java:1: error: \';\' expected");', 'runtime_error', 'RUNTIME_UNKNOWN', 1],
]
async function inBatches(items, work) { for (let i = 0; i < items.length; i += 6) await Promise.all(items.slice(i, i + 6).map(work)) }

test('real javac errors become accurate feedback on the learner\'s own lines', { skip: !hasJava }, async () => {
  const all = [...snippets.map(([topic, code, expected]) => [topic, code, expected, inMain(code)]), ...classes.map(([topic, code, expected]) => [topic, code, expected, whole(code)])]
  await inBatches(all, async ([topic, code, expected, { sourceCode, sourceMap }]) => {
    const feedback = describeExecution(await runJava(sourceCode), sourceMap)
    assert.equal(feedback.outcome, 'compilation_error', `${topic}: ${code}`)
    assert.deepEqual([feedback.compileOk, feedback.runtimeOk, feedback.validationOk], [false, null, null])
    if (expected) assert.deepEqual(feedback.diagnostics.map(item => [item.errorCode, item.line]), expected, `${topic}: ${code}`)
    for (const item of feedback.diagnostics) {
      assert.ok(item.line === null || item.line <= code.split('\n').length)
      assert.ok(item.message.length < 150 && item.hint.length < 110)
      // Feedback never quotes the learner's line or offers replacement code.
      assert.doesNotMatch(`${item.message} ${item.hint}`, /[;{}=]|println|"/)
    }
  })
})

test('runtime errors keep partial output and point at the visible line', { skip: !hasJava }, async () => {
  await inBatches(runtime, async ([code, outcome, errorCode, line]) => {
    const { sourceCode, sourceMap } = inMain(code)
    const result = await runJava(sourceCode); const feedback = describeExecution(result, sourceMap)
    assert.deepEqual([feedback.outcome, feedback.diagnostics[0].errorCode, feedback.diagnostics[0].line], [outcome, errorCode, line], code)
    assert.deepEqual([feedback.compileOk, feedback.runtimeOk], [true, false])
    if (errorCode === 'ARRAY_INDEX') assert.equal(learnerResponse(result, feedback).stdout, 'before\n')
  })
  const loop = whole('public class Main {\n  static void again() {\n    again();\n  }\n  public static void main(String[] a) {\n    again();\n  }\n}')
  const overflow = describeExecution(await runJava(loop.sourceCode), loop.sourceMap)
  assert.deepEqual([overflow.diagnostics[0].errorCode, overflow.diagnostics[0].line], ['STACK_OVERFLOW', 3])
})

test('source maps handle offsets, same-line wrappers, blank lines and generated code', () => {
  const { sourceMap } = wrapSource('a\nb { ', '\nint x;\r\n\r\nint y;', '\n}\n')
  assert.deepEqual(mapLocation(sourceMap, 2, 7), { line: 1, column: 3 })
  assert.deepEqual(mapLocation(sourceMap, 5, 3), { line: 4, column: 3 })
  for (const line of [1, 6, 7, NaN]) assert.equal(mapLocation(sourceMap, line), null)
  const generated = compilationDiagnostics("Main.java:6: error: ';' expected\nx\n ^\n1 error", sourceMap)[0]
  assert.equal(generated.line, null)
})

test('cascades collapse, limits and unknown errors stay neutral, services are not the learner\'s fault', () => {
  const map = wholeSource('a\nb\nc')
  const raw = "Main.java:2: error: unclosed string literal\nx\n^\nMain.java:2: error: ';' expected\nx\n  ^\nMain.java:3: error: reached end of file while parsing\nx\n ^\n3 errors"
  assert.deepEqual(compilationDiagnostics(raw, map).map(item => item.errorCode), ['UNCLOSED_STRING'])
  const uncertain = describeExecution({ status: { id: 11 }, stderr: raw }, map)
  assert.equal(uncertain.outcome, 'compilation_error')
  assert.equal(describeExecution({ status: { id: 6 }, compile_output: 'Main.java:2: error: something new\n' }, map).diagnostics[0].errorCode, 'COMPILATION_UNKNOWN')
  assert.doesNotMatch(describeExecution({ status: { id: 6 }, compile_output: '' }, map).diagnostics[0].hint, /highlighted/)
  assert.equal(describeExecution({ status: { id: 5 } }, map).diagnostics[0].errorCode, 'TIME_LIMIT')
  for (const result of [{ status: { id: 13 } }, { status: { id: 3 }, bridgeFailure: true }]) {
    const feedback = describeExecution(result, map)
    assert.deepEqual([feedback.outcome, feedback.diagnostics, feedback.compileOk], ['system_error', [], null])
  }
})

test('failed tasks are not Java errors, and browsers never receive raw or answer data', () => {
  const result = { status: { id: 3, description: 'Accepted' }, stdout: 'x\0', stderr: null, sourceMap: {}, gameState: { newHealth: 2.5 }, activityValidation: { passed: false, checks: [{ expectedValue: 3.5 }], messages: ['Review it.'] } }
  const feedback = describeExecution(result, null)
  assert.deepEqual([feedback.outcome, feedback.compileOk, feedback.runtimeOk, feedback.validationOk, feedback.diagnostics.length], ['success', true, true, false, 0])
  const sent = learnerResponse(result, feedback)
  assert.deepEqual(sent.gameState, { newHealth: 2.5 }); assert.deepEqual(sent.activityValidation, { passed: false })
  assert.doesNotMatch(JSON.stringify(sent), /3\.5|checks|sourceMap|compile_output|"stderr"/)
  const failed = { status: { id: 6 }, compile_output: "/srv/run/Main.java:1: error: ';' expected\n x\n^\n1 error", gameState: { newHealth: 1 } }
  const response = learnerResponse(failed, describeExecution(failed, wholeSource('x')))
  assert.equal(response.gameState, null); assert.doesNotMatch(JSON.stringify(response), /srv/)
  const record = executionRecord('int x\0 = 1', result, feedback)
  assert.equal(record.submittedCode, 'int x = 1'); assert.equal(record.details.stdout, 'x'); assert.doesNotMatch(JSON.stringify(record), /3\.5/)
  assert.match(executionRecord('x', failed, describeExecution(failed, wholeSource('x'))).details.rawDiagnostics, /expected/)
})

test('attempts store code and diagnostics; runner failures are not attempts', async () => {
  const saved = []
  const activity = { activity_id: 'L2P2', is_active: true, activity_type: 'code', validation_rules: {}, game_config: {} }
  const db = async (path, body) => path.startsWith('activities?') ? [activity] : path.startsWith('learnerprogress?') ? [{ activity_id: 'L2P2', status: 'unlocked' }] : (saved.push(JSON.parse(body.proof).attempt), {})
  const save = result => recordJavaResult('L2P2', result, 'learner', 'auth', { progressSecret: 'a'.repeat(64) }, { db })
  await save({ status: { id: 11 }, outcome: 'compilation_error', record: { submittedCode: 'int x', details: { compileOk: false } } })
  await save({ status: { id: 5 }, outcome: 'execution_limit' })
  assert.deepEqual(saved.map(item => [item.status, item.errorType, item.submittedCode]), [['compile_error', 'compilation', 'int x'], ['runtime_error', 'limit', undefined]])
  assert.deepEqual(await save({ status: { id: 13 }, outcome: 'system_error' }), { progress: null, attemptId: null })
  assert.equal(saved.length, 2)
})

test('task badge results expose verified IDs without private checks or answers', () => {
  const result = { status: { id: 3 }, gameState: { avatarX: 80 }, activityValidation: { passed: false, completedSteps: ['avatarX'], checks: [{ expectedValue: 'private' }] } }
  const feedback = describeExecution(result, wholeSource('code'))
  const response = learnerResponse(result, feedback)
  assert.deepEqual(response.activityValidation.completedSteps, ['avatarX'])
  assert.equal(JSON.stringify(response).includes('expectedValue'), false)
  assert.equal(learnerResponse({ ...result, bridgeError: 'Invalid state' }, feedback).activityValidation.completedSteps, undefined)
  assert.equal(learnerResponse({ ...result, gameState: null }, feedback).activityValidation.completedSteps, undefined)
})
