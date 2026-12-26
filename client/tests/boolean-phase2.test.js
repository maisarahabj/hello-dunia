import test from 'node:test'
import assert from 'node:assert/strict'
import { BOOLEAN_INITIAL, booleanPose, validateBooleanState } from '../../shared/booleanContract.mjs'
import { requestJavaExecution } from '../src/features/editor/executionClient.js'

test('all eight states resolve pose priority without changing any Java value', () => {
  for (const hasWeapon of [true,false]) for (const isAlive of [true,false]) for (const isSitting of [true,false]) {
    const state={hasWeapon,isAlive,isSitting}; const original={...state}
    assert.equal(booleanPose(validateBooleanState(state)), !isAlive?'lying':isSitting?'sitting':hasWeapon?'equipped':'standing')
    assert.deepEqual(state,original)
  }
  assert.deepEqual(BOOLEAN_INITIAL,{hasWeapon:false,isAlive:true,isSitting:false})
  for (const state of [{hasWeapon:true}, {hasWeapon:1,isAlive:true,isSitting:false},null]) assert.throws(()=>validateBooleanState(state))
})
test('L5P2 submits the exact snippet via the authenticated Java pipeline without injecting optional declarations', async()=>{
  await requestJavaExecution('boolean hasWeapon = true;', 'fixture', {activityId:'L5P2',fetchImpl:async(url,options)=>{
    assert.equal(url,'/api/activities/L5P2/executions');assert.equal(options.headers.Authorization,'Bearer fixture')
    assert.deepEqual(JSON.parse(options.body),{mainBody:'boolean hasWeapon = true;'})
    return new Response(JSON.stringify({status:{id:3,description:'Accepted'}}))
  }})
})
