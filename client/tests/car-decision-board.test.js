import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluateCar} from '../src/worlds/world-2/level-6/phase-1/trafficLogic.js'
import {switchResult} from '../../shared/logicActivities.mjs'
import {CAR_START,CAR_END,carDecisionPlan,carAnimationResult,decisionCarFacing} from '../src/worlds/world-2/level-6/phase-1/carDecisionBoard.js'
const [ifActivity,switchActivity]=JSON.parse(readFileSync(new URL('../../server/tests/fixtures/l6-car-switch.json',import.meta.url)))
test('all eight colours have identical destinations in if/else and switch',()=>{
 for(const colour of ifActivity.game_config.input.available_car_colours){
  const conditional=evaluateCar(colour,ifActivity.game_config),selected=switchResult(colour,switchActivity.game_config)
  assert.equal(selected.branch,conditional.branch)
  const a=carDecisionPlan(conditional),b=carDecisionPlan(selected)
  assert.deepEqual(a,b,'Every movement and pause must be identical for '+colour)
  assert.deepEqual(a,carDecisionPlan(carAnimationResult(colour)))
  assert.deepEqual(a[0].point,CAR_START);assert.deepEqual(b[0].point,CAR_START)
  assert.deepEqual(a.at(-2).point,CAR_END);assert.deepEqual(b.at(-2).point,CAR_END)
  assert.equal(a.filter(s=>s.kind==='check').length,conditional.index+1)
  assert.equal(b.filter(s=>s.kind==='check').length,selected.index+1)
  assert.deepEqual(b.filter(s=>s.kind==='check').map(s=>s.branch),['blue','green','yellow','other'].slice(0,selected.index+1))
  assert.ok(b.filter(s=>s.kind==='check').slice(0,-1).every(s=>s.state==='false'&&s.duration===1500))
  assert.deepEqual(a.slice(a.findLastIndex(s=>s.kind==='check')+1),b.slice(b.findLastIndex(s=>s.kind==='check')+1))
 }
 assert.throws(()=>switchResult('cat',switchActivity.game_config))
})
test('northwest travel selects the back texture; both other diagonals retain side views',()=>{
 assert.equal(decisionCarFacing([100,100],[50,50]),'back')
 assert.equal(decisionCarFacing([100,100],[50,150]),'left')
 assert.equal(decisionCarFacing([100,100],[150,50]),'right')
 assert.equal(decisionCarFacing([100,100],[150,150]),'right')
})

test('purple checks green before reaching the yellow junction, and yellow before the default junction',()=>{
 const plan=carDecisionPlan(carAnimationResult('purple'))
 const checks=plan.filter(s=>s.kind==='check')
 assert.deepEqual(checks.map(s=>s.branch),['blue','green','yellow','other'])
 const green=plan.findIndex(s=>s.kind==='check'&&s.branch==='green')
 const yellow=plan.findIndex(s=>s.kind==='check'&&s.branch==='yellow')
 const sourceX=step=>step.point[0]*1562/851
 assert.ok(plan.slice(0,green).filter(s=>s.kind==='move').every(s=>sourceX(s)<1100),'Do not visit the yellow junction before checking green')
 assert.ok(plan.slice(0,yellow).filter(s=>s.kind==='move').every(s=>sourceX(s)<1260),'Do not visit the default junction before checking yellow')
 assert.deepEqual(plan[green-1].point,[820*851/1562,180+500*851/1562])
 assert.deepEqual(plan[yellow-1].point,[1000*851/1562,180+600*851/1562])
})
