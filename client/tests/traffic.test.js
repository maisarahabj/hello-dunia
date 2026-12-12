import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COLOURS, BRANCHES, evaluateCar, creditArrival, ROUTES, trafficPlan, carFacing } from '../src/worlds/world-2/level-6/phase-1/trafficLogic.js'
const { activity } = JSON.parse(readFileSync(new URL('../../supabase/review/l6p1-workbook-normalized.json', import.meta.url)))

test('all eight cars take exactly one Java branch; subsequent conditions are skipped', () => {
  for (const colour of COLOURS) {
    const result = evaluateCar(colour, activity.game_config)
    const branch = ['blue','green','yellow'].includes(colour) ? colour : 'other'
    assert.equal(result.branch, branch)
    const index = BRANCHES.indexOf(branch)
    assert.deepEqual(result.states, BRANCHES.map((_, i) => i < index ? 'false' : i > index ? 'skipped' : i === 3 ? 'executed' : 'true'))
    assert.equal(result.states.filter(x => ['true','executed'].includes(x)).length, 1)
  }
  assert.throws(() => evaluateCar('black', activity.game_config))
})
test('only successful endpoint arrivals earn distinct branch credit', () => {
  let credits = []
  const green = evaluateCar('green', activity.game_config)
  assert.equal(creditArrival(credits, green, false), credits)
  credits = creditArrival(credits, green, true)
  assert.equal(credits.length, 1)
  for (const colour of ['red','purple','pink','orange','white']) credits = creditArrival(credits, evaluateCar(colour, activity.game_config), true)
  assert.equal(credits.length, 2)
  for (const colour of ['blue','yellow']) credits = creditArrival(credits, evaluateCar(colour, activity.game_config), true)
  assert.deepEqual(credits.map(x=>x.branch).sort(), [...activity.validation_rules.required_branches].sort())
  assert.equal(creditArrival(credits, {colour:'blue',branch:'other'}, true), credits)
})
test('default lane and common endpoint are distinct, with all routes converging', () => {
  const routes = Object.values(ROUTES)
  for (const points of routes) {
    assert.deepEqual(points.at(-1), routes[0].at(-1))
    assert.deepEqual(points[0], routes[0][0])
  }
  assert.notDeepEqual(ROUTES.other.at(-3), ROUTES.other.at(-1))
})

test('yellow physically visits blue and green before yellow, pausing 1.5 seconds per check', () => {
  const steps = trafficPlan(evaluateCar('yellow', activity.game_config))
  const checks = steps.filter(step => step.kind === 'check')
  assert.deepEqual(checks.map(step => [step.branch, step.state]), [['blue','false'],['green','false'],['yellow','true']])
  for (const step of checks) {
    assert.equal(step.duration, 1500)
    const index = steps.indexOf(step)
    assert.equal(steps[index - 1].kind, 'move')
    assert.equal(steps[index + 1].kind, 'move')
  }
  assert.equal(steps.at(-1).kind, 'arrived')
})

test('each colour visits only the checks up to its first match; facing follows horizontal travel', () => {
  for (const colour of COLOURS) {
    const result = evaluateCar(colour, activity.game_config)
    const checks = trafficPlan(result).filter(step => step.kind === 'check')
    assert.deepEqual(checks.map(step => step.branch), BRANCHES.slice(0, result.index + 1))
    assert.equal(checks.at(-1).branch, result.branch)
    const points = ROUTES[result.branch]
    for (let i = 1; i < points.length; i++) assert.equal(carFacing(points[i-1],points[i]), points[i][0] < points[i-1][0] ? 'left' : 'right')
  }
  assert.equal(carFacing([500,300],[350,220]),'left')
  assert.equal(carFacing([350,220],[500,300]),'right')
})
