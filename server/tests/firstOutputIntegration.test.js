import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { executePhase1Output } from '../src/activities/outputExecution.js'

test('First Output route returns genuine runner output and persisted completion without exact message matching',async()=>{
  let saved=0
  const server=createApp(executionConfig({}),{
    authenticate:async()=> 'learner',
    executePhase1Output:(input,config)=>executePhase1Output(input,config,{executeJava:async()=>({status:{id:3},stdout:'My own message\nAnother message\n'})}),
    recordJavaResult:async(id,result,user)=>{assert.equal(id,'L1P1');assert.equal(user,'learner');assert.equal(result.activityValidation.passed,true);saved++;return{progress:{completed:true},attemptId:'fixture-attempt'}},
  })
  server.listen(0,'127.0.0.1');await once(server,'listening')
  try{
    const response=await fetch(`http://127.0.0.1:${server.address().port}/api/activities/L1P1/executions`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer fixture'},body:JSON.stringify({sourceCode:'public class Main {}'})})
    assert.equal(response.status,200);const result=await response.json()
    assert.equal(result.learningProgress.completed,true);assert.equal(result.stdout,'My own message\nAnother message\n');assert.equal(saved,1)
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})

test('existing arithmetic evidence can complete the simplified criteria on a repeated evaluation',async()=>{
  const {readFileSync}=await import('node:fs')
  const {recordVisualInteraction}=await import('../src/services/learningProgress.js')
  const activity=JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json',import.meta.url))).find(a=>a.activity_id==='L4P101')
  const events=['1+3','3+2*4','(3+2)*4'].map(expression=>({type:'arithmetic',expression,dataType:'int'}))
  const progress=[{activity_id:'L3P2',status:'completed'},{activity_id:'L4P101',status:'unlocked',learning_evidence:{events,version:0}}]
  let writes=0
  const db=async(path,body)=>{
    if(path.startsWith('activities?'))return[activity]
    if(path.startsWith('learnerprogress?'))return progress
    if(path==='rpc/save_learning_proof'){const proof=JSON.parse(body.proof);assert.equal(proof.passed,true);assert.equal(proof.attempt,undefined);writes++;return{saved:true}}
    throw Error('Unexpected database path')
  }
  const state=await recordVisualInteraction('L4P101',events[0],'fixture-user','Bearer fixture',{progressSecret:'x'.repeat(64)},{db})
  assert.equal(writes,1);assert.equal(state.completed,true);assert.ok(state.objectives.every(o=>o.complete))
})
