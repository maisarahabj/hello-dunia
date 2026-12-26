import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { ExecutionError } from '../src/services/executionService.js'
import { openActivity, getLearningProgress, recordJavaResult } from '../src/services/learningProgress.js'
const activity = { ...JSON.parse(readFileSync(new URL('./fixtures/l5p2.json', import.meta.url))), is_active: true }

test('L5P2 HTTP authenticates, accepts snippets, records 100 points once and preserves completed progress', async()=>{
 const progress=[{activity_id:'L5P1',status:'completed'}];let bestScore=0;let executions=0
 const db=async(path,body)=>{
  if(path.startsWith('activities?'))return[activity]
  if(path.startsWith('learnerprogress?'))return structuredClone(progress)
  assert.equal(path,'rpc/save_learning_proof');const proof=JSON.parse(body.proof)
  let own=progress.find(p=>p.activity_id==='L5P2');if(!own){own={activity_id:'L5P2'};progress.push(own)}
  if(proof.passed)bestScore=activity.validation_rules.score
  own.status=proof.passed||own.status==='completed'?'completed':'unlocked'
  own.learning_evidence={events:proof.events,version:proof.version+1,verified:proof.passed||own.learning_evidence?.verified}
  return{saved:true}
 }
 const results=[{status:{id:3},gameState:{hasWeapon:true,isAlive:true,isSitting:false},activityValidation:{passed:true}},{status:{id:3},gameState:{hasWeapon:false,isAlive:false,isSitting:true},activityValidation:{passed:false,messages:['Keep exploring.']}},{status:{id:11},stderr:'Exception in thread "main" java.lang.ArithmeticException: / by zero',gameState:null}]
 const config={...executionConfig({}),progressSecret:'isolated-fixture-secret'.repeat(3)}
 const server=createApp(config,{
  authenticate:async req=>{if(!req.headers.authorization)throw new ExecutionError('sign-in-required',401);return'fixture'},
  openActivity:(id,user,auth,cfg)=>openActivity(id,user,auth,cfg,{db}),
  getLearningProgress:(id,user,auth,cfg)=>getLearningProgress(id,user,auth,cfg,{db}),
  recordJavaResult:(id,result,user,auth,cfg)=>recordJavaResult(id,result,user,auth,cfg,{db}),
  executeBooleans:async(source,row)=>{assert.equal(source,'boolean hasWeapon = true;');assert.equal(row.activity_id,'L5P2');return results[executions++]},
 })
 server.listen(0,'127.0.0.1');await once(server,'listening')
 try{
  const base=`http://127.0.0.1:${server.address().port}/api/activities/L5P2`;const headers={Authorization:'Bearer fixture','Content-Type':'application/json'}
  assert.equal((await fetch(base+'/progress')).status,401)
  const before=await fetch(base+'/progress',{headers}).then(r=>r.json());assert.equal(before.completed,false)
  for(let index=0;index<3;index++){
   const response=await fetch(base+'/executions',{method:'POST',headers,body:JSON.stringify({mainBody:'boolean hasWeapon = true;'})})
   assert.equal(response.status,200);const result=await response.json();assert.equal(result.learningProgress.completed,true)
  }
  assert.equal(bestScore,100)
  assert.equal((await fetch(base+'/progress',{headers}).then(r=>r.json())).completed,true)
  assert.equal((await fetch(base+'/executions',{method:'POST',headers,body:JSON.stringify({mainBody:'x',passed:true})})).status,400)
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
})
