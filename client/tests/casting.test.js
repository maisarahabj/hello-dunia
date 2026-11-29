import test from 'node:test'
import assert from 'node:assert/strict'
import { castingSequence, convertNumber, creditConversion } from '../src/worlds/world-1/level-3/phase-1/phase1Logic.js'
import { heartFill, validateHealthState } from '../../shared/healthContract.mjs'
import { requestJavaExecution } from '../src/features/editor/executionClient.js'
import { MAIN_PREFIX, MAIN_SUFFIX } from '../../shared/variablesContract.mjs'

test('conversions validate decimal input and reproduce truncation and binary32 display', () => {
  for (const bad of ['', ' ', '-1', '11', '1e1', '5.333', '5.25', '5.35', 'NaN', '.5', '0x5']) assert.throws(() => convertNumber(bad, 'int'))
  assert.equal(convertNumber('5.9', 'int').display, '5')
  assert.equal(convertNumber('5.9', 'int').discarded, '.9')
  assert.equal(convertNumber('5.1', 'int').discarded, '.1')
  assert.equal(convertNumber('5.3', 'float').display, '5.3')
  assert.equal(convertNumber('5', 'double').display, '5.0')
  assert.equal(convertNumber('0005.3', 'int').java, 'int converted = (int) 5.3;')
  assert.equal(convertNumber('0', 'float').display, '0.0')
  assert.equal(convertNumber('10', 'int').display, '10')
  assert.equal(convertNumber('5.0', 'int').discarded, '')
})

test('mission credit is distinct, ordered, retryable and preserved after completion', () => {
  let credits = creditConversion({}, convertNumber('0', 'double'))
  assert.equal(credits.widen_int_to_double, 0)
  credits = creditConversion(credits, convertNumber('5.3', 'float'))
  credits = creditConversion(credits, convertNumber('5.9', 'int'))
  assert.equal(Object.keys(credits).length, 3)
  assert.deepEqual(creditConversion(credits, convertNumber('5.9', 'int')), credits)
  credits = creditConversion(credits, convertNumber('4.7', 'int'))
  assert.equal(Object.keys(credits).length, 3)
  assert.deepEqual(creditConversion(credits, convertNumber('8', 'int')), credits)
})

test('storyboard counts whole tiles then reveals fraction, reject, return and final output in order', () => {
  const steps = castingSequence(convertNumber('5.6', 'int'))
  const tiles = steps.filter(step => step.kind === 'tile')
  assert.deepEqual(tiles.map(step => step.tile.texture), ['tile', 'tile', 'tile', 'tile', 'tile', 'twoThirdTile'])
  for (const step of tiles) assert.equal(steps[steps.indexOf(step) - 1].kind, 'move')
  const index = kind => steps.findIndex(step => step.kind === kind)
  assert.ok(index('reject') > steps.indexOf(tiles.at(-1)))
  assert.ok(index('discard') > index('reject'))
  assert.ok(index('return') > index('discard'))
  assert.ok(index('output') > index('return'))
  assert.equal(steps.at(-1).kind, 'complete')
  const duration = steps.reduce((sum, step) => sum + (step.duration || 0), 0)
  assert.ok(duration >= 8000 && duration <= 10000, duration)
})

test('fraction buckets and zero/whole/floating conversions follow the agreed visual rules', () => {
  for (const target of ['int', 'float', 'double']) for (let digit = 1; digit <= 9; digit++) {
    const steps = castingSequence(convertNumber(`0.${digit}`, target))
    assert.deepEqual(steps.filter(step => step.kind === 'tile').map(step => step.tile.texture), [digit <= 3 ? 'thirdTile' : 'twoThirdTile'])
    assert.equal(steps.some(step => step.kind === 'reject'), target === 'int')
    assert.equal(steps.some(step => step.kind === 'discard'), target === 'int')
  }
  for (const input of ['0', '5', '10']) {
    const steps = castingSequence(convertNumber(input, 'int'))
    assert.equal(steps.filter(step => step.kind === 'tile').length, Number(input))
    assert.equal(steps.some(step => step.kind === 'reject'), false)
  }
})

test('hearts use continuous fills and health payloads cannot inject invalid values or types', () => {
  assert.equal(heartFill(60.5, 6), .04999999999999982)
  assert.equal(heartFill(100, 9), 1)
  assert.equal(heartFill(0, 0), 0)
  assert.equal(heartFill(45.5, 4), .5499999999999998)
  const valid = { originalHealth: 60.5, health: 60, sourceType: 'double', targetType: 'int' }
  assert.deepEqual(validateHealthState(valid), valid)
  for (const bad of [{ ...valid, health: NaN }, { ...valid, health: -1 }, { ...valid, targetType: 'String' }, { ...valid, health: 101 }, { ...valid, extra: true }]) assert.throws(() => validateHealthState(bad))
})

test('health execution uses its authenticated activity endpoint and sends no task answer keys', async () => {
  const source = MAIN_PREFIX + 'double calculatedHealth = 60.5;\n' + MAIN_SUFFIX
  await requestJavaExecution(source, 'session-token', { activityId: 'L3P2', fetchImpl: async (url, options) => {
    assert.equal(url, '/api/activities/L3P2/executions')
    assert.equal(options.headers.Authorization, 'Bearer session-token')
    assert.deepEqual(JSON.parse(options.body), { mainBody: 'double calculatedHealth = 60.5;\n' })
    return { ok: true, json: async () => ({ status: { id: null }, sourceDiagnostic: { message: 'Declare health.' } }) }
  } })
})
