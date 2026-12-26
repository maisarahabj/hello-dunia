import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LOOP_DEFAULTS, arrayAction, conditionalResult, evaluateLogicEvidence, javaCondition, loopPlan, switchResult } from '../../shared/logicActivities.mjs'

const refs = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url)))
const activity = id => refs.find(row => row.activity_id === id)
const check = (id, events) => { const row = activity(id); return evaluateLogicEvidence(id, row.game_config, row.validation_rules, events) }
const loop = (overrides = {}) => ({ kind: 'loop', loopType: 'for', start: 0, target: 3, operator: '<', update: '++', ...overrides })

test('Boolean and branch objectives require unique learner states and completed branch events', () => {
  assert.equal(check('L5P1', []).complete, false)
  assert.equal(check('L5P1', [{ kind: 'boolean', value: false }, { kind: 'boolean', value: false }]).complete, false)
  assert.equal(check('L5P1', [{ kind: 'boolean', value: false }, { kind: 'boolean', value: true }]).complete, true)
  const config = activity('L6P101').game_config
  assert.deepEqual(conditionalResult('blue', config).states, ['true', 'skipped', 'skipped', 'skipped'])
  assert.deepEqual(conditionalResult('yellow', config).states, ['false', 'false', 'true', 'skipped'])
  assert.equal(conditionalResult('red', config).branch, 'other')
  assert.equal(check('L6P101', ['blue', 'green', 'yellow', 'red'].map(colour => ({ kind: 'conditional', colour }))).complete, true)
  assert.throws(() => conditionalResult('not-a-colour', config))
})

test('Switch default only executes for unmatched values and credit counts distinct matching cases', () => {
  const config = activity('L6P102').game_config
  assert.equal(switchResult('cat', config).matched, true)
  assert.equal(switchResult('cat', config).output, 'Meow!')
  assert.equal(switchResult('tree', config).matched, false)
  assert.equal(switchResult('tree', config).output, 'No matching case!')
  assert.equal(check('L6P102', ['cat', 'cat'].map(value => ({ kind: 'switch', value }))).complete, false)
  assert.equal(check('L6P102', ['cat', 'duck', 'candle'].map(value => ({ kind: 'switch', value }))).complete, true)
})

test('Java loop model handles precheck and postcheck order, exactly ten iterations and final boundary', () => {
  const config = activity('L7P1').game_config
  const plan = loopPlan(loop(), config)
  assert.deepEqual(plan.shots.map(shot => shot.goals), [1, 2, 3])
  assert.equal(plan.finalGoals, 3)
  assert.equal(loopPlan(loop({ start: 3, target: 3 }), config).iterations, 0)
  assert.equal(loopPlan(loop({ loopType: 'do_while', start: 3, target: 3 }), config).iterations, 1)
  assert.equal(loopPlan(loop({ start: 0, target: 9, operator: '<=' }), config).iterations, 10)
  assert.equal(loopPlan(loop({ start: 10, target: 1, operator: '>=', update: '--' }), config).finalGoals, 0)
  assert.equal(loopPlan(loop({ start: 0, target: 0, operator: '>=', update: '--' }), config).finalGoals, -1)
  assert.throws(() => loopPlan(loop({ start: 0, target: 10, operator: '<=' }), config), /exceed/)
  assert.throws(() => loopPlan(loop({ start: 0, target: 3, update: '--' }), config), /exceed/)
  assert.throws(() => loopPlan(loop({ start: 1.5 }), config), /whole/)
  assert.throws(() => javaCondition(0, '===', 1))
})

test('Default loop setup takes shots for every loop type', () => {
  const config = activity('L7P1').game_config
  for (const loopType of config.input.loop_types) assert.equal(loopPlan({ kind: 'loop', loopType, ...LOOP_DEFAULTS }, config).iterations, 5)
})
test('Loop objectives require natural successful run with initially false do-while condition', () => {
  assert.equal(check('L7P1', [loop(), loop({ loopType: 'while' }), loop({ loopType: 'do_while' })]).complete, false)
  assert.equal(check('L7P1', [loop(), loop({ loopType: 'while' }), loop({ loopType: 'do_while', start: 4, target: 4 })]).complete, true)
  assert.equal(check('L7P1', [loop({ start: 0, target: 10, operator: '<=' })]).validEvidence.length, 0)
})

test('Array fill/find/replace preserves indices, current values and fixed length; invalid interactions cannot earn credit', () => {
  const config = activity('L8P1').game_config
  let values = [...config.array.initial_values]
  const events = []
  for (const animal of ['pig', 'dog', 'penguin', 'duck', 'cat']) {
    const event = arrayAction(values, 'fill', undefined, animal, config)
    events.push(event); values = event.values
  }
  assert.deepEqual(values, ['pig', 'dog', 'penguin', 'duck', 'cat'])
  assert.throws(() => arrayAction(values, 'fill', undefined, 'pig', config), /full/)
  assert.throws(() => arrayAction(values, 'find', -1, undefined, config), /index/)
  assert.throws(() => arrayAction(values, 'find', 5, undefined, config), /index/)
  assert.throws(() => arrayAction(values, 'find', 1.5, undefined, config), /index/)
  const found = arrayAction(values, 'find', 1, undefined, config)
  assert.equal(found.value, 'dog'); assert.deepEqual(found.values, values)
  events.push(found)
  assert.equal(check('L8P1', events).complete, false)
  const same = arrayAction(values, 'replace', 1, 'dog', config)
  assert.equal(check('L8P1', [...events, same]).complete, false)
  const replaced = arrayAction(values, 'replace', 1, 'dinosaur', config)
  events.push(replaced)
  const result = check('L8P1', events)
  assert.equal(result.complete, true); assert.equal(result.values.length, 5); assert.equal(result.values[1], 'dinosaur')
  const fabricated = { ...replaced, values: ['dinosaur', 'dinosaur', 'dinosaur', 'dinosaur', 'dinosaur'] }
  assert.equal(check('L8P1', [fabricated]).complete, false)
  assert.equal(check('L8P1', result.validEvidence).complete, true)
})

test('Array evidence retains repeated transitions so revisiting and replacement replay stay consistent', () => {
  const config = activity('L8P1').game_config
  const first = arrayAction(config.array.initial_values, 'fill', undefined, 'pig', config)
  const a = arrayAction(first.values, 'replace', 0, 'dog', config)
  const b = arrayAction(a.values, 'replace', 0, 'pig', config)
  const result = check('L8P1', [first, a, b, a, b])
  assert.equal(result.validEvidence.length, 5)
  assert.deepEqual(check('L8P1', result.validEvidence).values, b.values)
})


test('IF needs any one matching colour and one default branch; previous exploration remains usable', () => {
  const run = colours => check('L6P101', colours.map(colour => ({ kind: 'conditional', colour })))
  for (const colour of ['blue', 'green', 'yellow']) {
    assert.equal(run([colour]).complete, false)
    assert.equal(run([colour, colour]).complete, false)
    assert.equal(run([colour, 'red']).complete, true)
    assert.equal(run(['red', colour]).complete, true)
    assert.equal(run([colour, 'red']).objectives.length, 2)
  }
  assert.equal(run(['red', 'pink', 'white']).complete, false)
  assert.equal(run(['blue', 'green', 'yellow']).complete, false)
  assert.equal(run(['blue', 'green', 'yellow', 'red']).complete, true)
})


test('Every loop uses the strict or inclusive continuation boundary before its final counter update', () => {
  const config = activity('L7P1').game_config
  for (const loopType of config.input.loop_types) {
    for (const [start, operator, update, expected, final] of [
      [0, '<', '++', [0, 1, 2, 3, 4], 5],
      [0, '<=', '++', [0, 1, 2, 3, 4, 5], 6],
      [10, '>', '--', [10, 9, 8, 7, 6], 5],
      [10, '>=', '--', [10, 9, 8, 7, 6, 5], 4],
      [5, '==', '++', [5], 6],
      [3, '!=', '++', [3, 4], 5],
    ]) {
      const plan = loopPlan(loop({ loopType, start, target: 5, operator, update }), config)
      assert.deepEqual(plan.shots.map(shot => shot.before), expected)
      assert.equal(plan.finalGoals, final)
      assert.equal(javaCondition(final, operator, 5), false)
    }
  }
})
