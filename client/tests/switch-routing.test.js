import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { switchResult, evaluateLogicEvidence } from '../../shared/logicActivities.mjs'
import { switchPlan, SWITCH_CHECKS, SWITCH_START, SWITCH_END } from '../src/worlds/world-2/shared/switchLogic.js'

const row = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url))).find(row => row.activity_id === 'L6P102')
test('switch routes every selectable value through only earlier checks and its selected lane, then one endpoint', () => {
  for (const value of row.game_config.input.available_values) {
    const result = switchResult(value, row.game_config)
    const plan = switchPlan(result, row.game_config)
    const checks = plan.filter(step => step.kind === 'check')
    assert.equal(checks.length, result.index + 1)
    assert.ok(checks.slice(0, -1).every(step => step.state === 'false' && step.duration === 1500))
    assert.equal(checks.at(-1).state, 'true')
    assert.equal(checks.at(-1).branch, result.matched ? value : 'default')
    assert.deepEqual(plan[0].point, SWITCH_START)
    assert.deepEqual(plan.at(-2).point, SWITCH_END)
    assert.equal(plan.at(-1).kind, 'arrived')
    const lastCheck = plan.findLastIndex(step => step.kind === 'check')
    const junction = SWITCH_CHECKS[result.index]
    assert.deepEqual(plan[lastCheck + 1].point, [junction[0] - 31, junction[1] + 16])
  }
})
test('one matching switch case plus default complete; neither category alone is enough', () => {
  const check = values => evaluateLogicEvidence('L6P102', row.game_config, row.validation_rules, values.map(value => ({ kind: 'switch', value })))
  assert.equal(check(['cat', 'cat', 'candle']).complete, true)
  assert.equal(check(['cat', 'dog']).complete, false)
  assert.equal(check(['candle', 'tree', 'television']).complete, false)
  assert.equal(check(['cat', 'dog', 'candle']).complete, true)
  assert.equal(check(['unknown', 'candle']).complete, false)
})
