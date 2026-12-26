import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {getLearningProgress,recordVisualInteraction} from '../src/services/learningProgress.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l6-car-switch.json',import.meta.url)))[1]
test('saved animal credit survives the switch to cars while new animal interactions are rejected',async()=>{
 let saved={activity_id:'L6P102',status:'unlocked',learning_evidence:{version:4,events:[{kind:'switch',value:'cat'}]}}
 const db=async(path,body)=>{
  if(path.startsWith('activities?'))return [activity]
  if(path.startsWith('learnerprogress?'))return [{activity_id:'L6P101',status:'completed'},saved]
  const proof=JSON.parse(body.proof)
  assert.equal(proof.version,4)
  saved={activity_id:'L6P102',status:proof.passed?'completed':'unlocked',learning_evidence:{version:5,events:proof.events,verified:proof.passed}}
  return {saved:true}
 }
 const cfg={progressSecret:'fixture-secret-for-car-switch-testing'.repeat(2)}
 const before=await getLearningProgress('L6P102','fixture','Bearer fixture',cfg,{db})
 assert.equal(before.objectives[0].complete,true);assert.equal(before.objectives[1].complete,false)
 await assert.rejects(()=>recordVisualInteraction('L6P102',{kind:'switch',value:'cat'},'fixture','Bearer fixture',cfg,{db}),{code:'invalid-interaction'})
 const after=await recordVisualInteraction('L6P102',{kind:'switch',value:'orange'},'fixture','Bearer fixture',cfg,{db})
 assert.equal(after.completed,true);assert.equal(after.objectives.every(o=>o.complete),true)
 assert.deepEqual(saved.learning_evidence.events,[{kind:'switch',value:'blue'},{kind:'switch',value:'orange'}])
})
