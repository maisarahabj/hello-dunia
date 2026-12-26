import test from'node:test'
import assert from'node:assert/strict'
import{ammoIconCount,AmmoPlayback,validateAmmoState}from'../../shared/ammoContract.mjs'
import{requestJavaExecution}from'../src/features/editor/executionClient.js'
const state=(initialAmmo=100,count=initialAmmo)=>({kind:'ammo',configId:'verified',loopType:'for',initialAmmo,finalAmmo:initialAmmo-count,firingEnabled:true,values:Array.from({length:count},(_,i)=>initialAmmo-i-1),missionId:initialAmmo===100&&count===100?'for':null})
test('one icon represents up to ten rounds; every shot consumes actual verified output and resets rewind it',()=>{
 assert.deepEqual([100,99,91,90,81,80,11,10,1,0].map(ammoIconCount),[10,10,10,9,9,8,2,1,1,0])
 const m=new AmmoPlayback();m.apply(state());assert.equal(m.ammo,100)
 for(let i=0;i<100;i++){const shot=m.fire();assert.equal(shot.ammo,99-i);assert.equal(shot.finished,i===99);assert.equal(m.output.at(-1),shot.ammo)}
 assert.equal(m.fire(),null);m.reset();assert.equal(m.ammo,100);assert.deepEqual(m.output,[]);m.stop();assert.equal(m.fire(),null)
})
test('zero/partial/false sequences are valid, malformed or increasing values cannot become playback',()=>{
 const m=new AmmoPlayback();m.apply(state(50,1));assert.equal(m.fire().ammo,49);assert.equal(m.fire(),null)
 m.apply({...state(50,0),firingEnabled:false});assert.equal(m.fire(),null)
 for(const bad of [{...state(),initialAmmo:-1},{...state(),initialAmmo:101},{...state(),values:[100]},{...state(),values:[99,97]},{...state(),firingEnabled:false}])assert.throws(()=>validateAmmoState(bad))
})
test('ammo submits learner statements to its own endpoint for backend wrapping',async()=>{
 const program='int ammo=100;'
 await requestJavaExecution(program,'token',{activityId:'L7P2',fetchImpl:async(path,options)=>{assert.equal(path,'/api/activities/L7P2/executions');assert.deepEqual(JSON.parse(options.body),{mainBody:program});return new Response(JSON.stringify({status:{id:3}}))}})
})
