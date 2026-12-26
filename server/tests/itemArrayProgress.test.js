import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {createApp} from '../src/app.js'
import {executionConfig} from '../src/config/executionConfig.js'
import {getLearningProgress,loadLearningContext,recordJavaResult,recordVisualInteraction} from '../src/services/learningProgress.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l8p2.json',import.meta.url)))
test('L8P2 route enforces prerequisites, credits in order once, persists across reloads and never revokes completion',async t=>{
 const progress=[]
 const db=async(path,body)=>{
  if(path.startsWith('activities?'))return [activity]
  if(path.startsWith('learnerprogress?'))return structuredClone(progress)
  assert.equal(path,'rpc/save_learning_proof')
  const p=JSON.parse(body.proof);let own=progress.find(r=>r.activity_id==='L8P2')
  if(!own)progress.push(own={activity_id:'L8P2',status:'unlocked'})
  own.status=p.passed||own.status==='completed'?'completed':'unlocked';own.learning_evidence={events:p.events,version:p.version+1,verified:p.passed||own.learning_evidence?.verified}
  return {saved:true}
 }
 const config={...executionConfig({}),perUser:60,progressSecret:'array-test-proof-secret'.repeat(3)}
 const inject=fn=>(...args)=>fn(...args,{db})
 const server=createApp(config,{
  authenticate:async()=> 'fixture',getLearningProgress:inject(getLearningProgress),loadLearningContext:inject(loadLearningContext),recordJavaResult:inject(recordJavaResult),recordVisualInteraction:inject(recordVisualInteraction),
  executeItemArray:async(source,_activity,_config,options)=>{
   const missionId=source==='fail'?null:source
   return {status:{id:source==='fail'?11:3},stdout:'',gameState:missionId?{kind:'item_array',items:['coin','weapon','coin']}:null,verifiedItemArray:missionId?{missionId,state:{kind:'item_array',items:['coin','weapon','coin']}}:null,activityValidation:{passed:options.completed||missionId==='access',missionId}}
  },
 })
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close()})
 const base=`http://127.0.0.1:${server.address().port}/api/activities/L8P2`
 const run=async source=>{const response=await fetch(base+'/executions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mainBody:source})});return {status:response.status,...await response.json()}}
 assert.equal((await fetch(base+'/progress')).status,403)
 progress.push({activity_id:'L8P1',status:'completed'})
 assert.equal((await fetch(base+'/progress')).status,200)
 let r=await run('replace');assert.equal(r.learningProgress.objectives.filter(o=>o.complete).length,0)
 r=await run('fill');assert.equal(r.learningProgress.objectives.filter(o=>o.complete).length,1)
 r=await run('fill');assert.equal(r.learningProgress.evidence.filter(e=>e.kind==='item_array_mission').length,1)
 r=await run('fail');assert.equal(r.learningProgress.objectives.filter(o=>o.complete).length,1)
 r=await run('replace');assert.equal(r.learningProgress.completed,false)
 r=await run('access');assert.equal(r.learningProgress.completed,true)
 r=await run('fail');assert.equal(r.learningProgress.completed,true)
 const reloaded=await fetch(base+'/progress').then(r=>r.json());assert.equal(reloaded.completed,true);assert.equal(reloaded.objectives.filter(o=>o.complete).length,3)
 assert.equal((await fetch(base+'/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:{kind:'item_array_mission',missionId:'access'}})})).status,400)
})
