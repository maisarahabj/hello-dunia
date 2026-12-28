import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { ExecutionError } from '../src/services/executionService.js'
import { validatePhase1Output, executePhase1Output } from '../src/activities/outputExecution.js'
import { evaluateVisualEvidence } from '../src/activities/phase1Validation.js'
import { hasVerifiedCompletion, ensureActivityOpen, getLearningProgress, recordVisualInteraction, recordJavaResult } from '../src/services/learningProgress.js'

const reference = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url), 'utf8'))
const activity = id => reference.find(a => a.activity_id === id)
const config = { ...executionConfig({}), progressSecret: 'a'.repeat(64), supabaseUrl: 'https://fixture.supabase.co', supabaseKey: 'fixture-public' }
const result = stdout => ({ status: { id: 3, description: 'Accepted' }, stdout })

test('L1P1 accepts one or more arbitrary nonempty lines in ONE successful run and preserves their order', async () => {
  for (const stdout of ['Hello\n', 'first\n \n\t\n', 'a\na\n', 'first\n \nsecond\nthird\n', 'hi\r\nthere\r\n', 'one\rtwo']) assert.equal(validatePhase1Output(result(stdout)).passed, true)
  for (const stdout of [' \n\t\n', '\n\n', '', null]) assert.equal(validatePhase1Output(result(stdout)).passed, false)
  assert.deepEqual(validatePhase1Output(result('one\n two \nthree\n')).avatarLines, [' two ', 'three'])
  for (const id of [6, 11, 5]) assert.deepEqual(validatePhase1Output({ ...result('a\nb'), status: { id } }), { passed: false, nonemptyLineCount: 0, avatarLines: [] })
  let runs = 0
  const response = await executePhase1Output({ sourceCode: 'real Java source' }, {}, { executeJava: async input => { runs++; assert.equal(input.sourceCode, 'real Java source'); return result('any\nmessages') } })
  assert.equal(runs, 1); assert.equal(response.activityValidation.passed, true)
})

test('legacy visual completion cannot unlock Level 2; historical coding completion can', () => {
  const visual = [{ activity_id: 'L1P1', status: 'completed' }]
  assert.equal(hasVerifiedCompletion('L1P1', visual), false)
  assert.throws(() => ensureActivityOpen(activity('L2P1'), visual), { code: 'activity-locked' })
  assert.equal(hasVerifiedCompletion('L1P1', [...visual, { activity_id: 'L1P2', status: 'completed' }]), true)
  assert.equal(hasVerifiedCompletion('L1P1', [{ ...visual[0], learning_evidence: { verified: true } }]), true)
  assert.throws(() => ensureActivityOpen(activity('L7P1'), [{ activity_id: 'L6P102', status: 'completed' }]), { code: 'activity-locked' })
})

test('type matching and four casting missions recompute from configured learner inputs', () => {
  const matching = activity('L2P1')
  const events = matching.validation_rules.required_matches.map(m => ({ kind: 'type_match', tokenId: m.token_id, slotId: m.slot_id }))
  assert.equal(evaluateVisualEvidence(matching, []).complete, false)
  assert.equal(evaluateVisualEvidence(matching, events).complete, true)
  assert.equal(evaluateVisualEvidence(matching, Array(5).fill(events[0])).complete, false)
  assert.equal(evaluateVisualEvidence(matching, [{ ...events[0], slotId: 'double' }]).validEvidence.length, 0)
  const cast = activity('L3P1')
  const castEvents = [{ input: '5', target: 'double' }, { input: '6.25', target: 'float' }, { input: '6.25', target: 'int' }, { input: '6.75', target: 'int' }].map(e => ({ kind: 'conversion', ...e }))
  assert.equal(evaluateVisualEvidence(cast, castEvents).complete, true)
  assert.equal(evaluateVisualEvidence(cast, castEvents.slice(0, 3)).complete, false)
  assert.equal(evaluateVisualEvidence(cast, [castEvents[0], castEvents[1], castEvents[2], { ...castEvents[2] }]).complete, false)
  assert.equal(evaluateVisualEvidence(cast, [{ kind: 'conversion', input: '99', target: 'int' }]).validEvidence.length, 0)
})

function databaseFixture(a, initialProgress = [], conflict = false) {
  let progress = structuredClone(initialProgress), attempts = [], writes = 0
  const db = async (path, body) => {
    if (path.startsWith('activities?')) return [a]
    if (path.startsWith('learnerprogress?')) return structuredClone(progress)
    if (path === 'rpc/save_learning_proof') {
      assert.equal(body.signature, createHmac('sha256', config.progressSecret).update(body.proof).digest('hex'))
      const proof = JSON.parse(body.proof)
      assert.equal(proof.userId, 'fixture-user'); assert.equal(proof.activityId, a.activity_id)
      writes++
      if (conflict && writes === 1) { const own = progress.find(p => p.activity_id === a.activity_id); own.learning_evidence.version++; throw new ExecutionError('progress-conflict', 409) }
      let own = progress.find(p => p.activity_id === a.activity_id)
      if (!own) { own = { activity_id: a.activity_id, status: 'unlocked' }; progress.push(own) }
      own.status = own.status === 'completed' || proof.passed ? 'completed' : 'unlocked'
      own.learning_evidence = { events: proof.events, version: proof.version + 1, verified: own.learning_evidence?.verified || proof.passed }
      if (proof.attempt) attempts.push(proof.attempt)
      return { saved: true, version: proof.version + 1 }
    }
    throw new Error(`Unexpected path: ${path}`)
  }
  return { db, get attempts() { return attempts }, get writes() { return writes } }
}

test('visual progress survives reload, ignores duplicate evidence, creates no Java attempts and retries CAS conflict', async () => {
  const a = activity('L5P1')
  const fixture = databaseFixture(a, [{ activity_id: 'L4P103', status: 'completed' }, { activity_id: a.activity_id, status: 'unlocked', learning_evidence: { version: 0, events: [], verified: false } }], true)
  const first = await recordVisualInteraction(a.activity_id, { kind: 'boolean', value: true }, 'fixture-user', 'Bearer fixture', config, fixture)
  assert.equal(first.completed, false); assert.equal(first.version, 2); assert.equal(fixture.writes, 2)
  await recordVisualInteraction(a.activity_id, { kind: 'boolean', value: true }, 'fixture-user', 'Bearer fixture', config, fixture)
  assert.equal(fixture.writes, 2)
  await recordVisualInteraction(a.activity_id, { kind: 'boolean', value: false }, 'fixture-user', 'Bearer fixture', config, fixture)
  const reloaded = await getLearningProgress(a.activity_id, 'fixture-user', 'Bearer fixture', config, fixture)
  assert.equal(reloaded.completed, true); assert.equal(reloaded.evidence.length, 2); assert.equal(fixture.attempts.length, 0)
  await assert.rejects(recordVisualInteraction(a.activity_id, { kind: 'boolean', value: 'true', completed: true }, 'fixture-user', 'Bearer fixture', config, fixture), { code: 'invalid-interaction' })
})

test('only real Java outcomes record attempts; later failures preserve earned completion', async () => {
  const a = activity('L1P1'), fixture = databaseFixture(a)
  const successful = { ...result('x\ny'), activityValidation: { passed: true }, time: '0.04' }
  const first = await recordJavaResult(a.activity_id, successful, 'fixture-user', 'Bearer fixture', config, fixture)
  assert.equal(first.progress.completed, true); assert.equal(fixture.attempts[0].status, 'success'); assert.equal(fixture.attempts[0].executionTimeMs, 40)
  const failed = await recordJavaResult(a.activity_id, { status: { id: 6 }, activityValidation: { passed: false } }, 'fixture-user', 'Bearer fixture', config, fixture)
  assert.equal(failed.progress.completed, true); assert.equal(fixture.attempts[1].status, 'compile_error'); assert.equal(fixture.attempts[1].passed, false)
  await recordJavaResult(a.activity_id, { status: { id: null }, sourceDiagnostic: { message: 'Check declarations' } }, 'fixture-user', 'Bearer fixture', config, fixture)
  assert.equal(fixture.attempts.length, 2)
})

test('new authenticated HTTP routes accept only event evidence and retain genuine L1 output', async t => {
  const server = createApp({ ...config, progressSecret: '' }, {
    authenticate: async req => { if (!req.headers.authorization) throw new ExecutionError('sign-in-required', 401); return 'fixture-user' },
    getLearningProgress: async id => ({ completed: false, evidence: [], id }),
    recordVisualInteraction: async (id, event) => ({ completed: false, evidence: [event], id }),
    executePhase1Output: async () => ({ ...result('arbitrary\nmessages'), activityValidation: { passed: true } }),
    recordJavaResult: async () => ({ progress: { completed: true }, attemptId: 'real-test-result' }),
    assist: { ask: async () => { throw new ExecutionError('assist-rate-limit', 429) } },
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close())
  const base = `http://127.0.0.1:${server.address().port}`
  const headers = { authorization: 'Bearer fixture', 'Content-Type': 'application/json' }
  assert.equal((await fetch(`${base}/api/activities/L5P1/progress`)).status, 401)
  assert.equal((await fetch(`${base}/api/activities/L5P1/progress`, { headers })).status, 200)
  assert.equal((await fetch(`${base}/api/activities/L5P1/progress`, { method: 'POST', headers, body: JSON.stringify({ event: { kind: 'boolean', value: true }, completed: true }) })).status, 400)
  const run = await fetch(`${base}/api/activities/L1P1/executions`, { method: 'POST', headers, body: JSON.stringify({ sourceCode: 'public class Main {}' }) })
  assert.equal(run.status, 200); assert.equal((await run.json()).progress.completed, true)
  assert.equal((await fetch(`${base}/api/assist`, { method: 'POST', headers, body: JSON.stringify({ activityId: 'L1P1', message: 'What is Java?' }) })).status, 429)
})

test('L6P2 completion requires verified execution AND observed left/right/jump; failures and reload retain credit',async()=>{
  const a={...JSON.parse(readFileSync(new URL('./fixtures/l6p2.json',import.meta.url))),is_active:true}
  const {recordMovementInteraction}=await import('../src/services/learningProgress.js')
  const fixture=databaseFixture(a,[{activity_id:'L6P102',status:'completed'}])
  const configuration={configId:'java-verified',initializers:{avatarX:0,avatarY:0},avatarSpeed:5,jumpHeight:50,actions:{leftButton:{enabled:true,dx:-5,dy:0},rightButton:{enabled:true,dx:5,dy:0},upButton:{enabled:true,dx:0,dy:50}}}
  const args=['fixture-user','Bearer fixture',config,fixture]
  const event=input=>({configId:'java-verified',input,from:{x:0,y:0},to:{x:input==='leftButton'?-5:input==='rightButton'?5:0,y:input==='upButton'?50:0}})
  await assert.rejects(recordMovementInteraction('L6P2',event('leftButton'),...args),{code:'invalid-interaction'})
  const run=await recordJavaResult('L6P2',{status:{id:3},verifiedMovement:configuration,activityValidation:{passed:false}},...args)
  assert.equal(run.progress.completed,false);assert.equal(fixture.attempts.length,1)
  await assert.rejects(recordMovementInteraction('L6P2',{...event('leftButton'),configId:'stale'},...args),{code:'invalid-interaction'})
  await assert.rejects(recordMovementInteraction('L6P2',{...event('leftButton'),from:{x:-300,y:0},to:{x:-300,y:0}},...args),{code:'invalid-interaction'})
  for(const input of ['leftButton','rightButton','upButton'])await recordMovementInteraction('L6P2',event(input),...args)
  const reloaded=await getLearningProgress('L6P2',...args)
  assert.equal(reloaded.completed,true);assert.equal(reloaded.objectives.filter(o=>o.complete).length,3)
  assert.equal(fixture.attempts.length,1)
  const failed=await recordJavaResult('L6P2',{status:{id:6}},...args)
  assert.equal(failed.progress.completed,true);assert.equal(fixture.attempts.length,2)
})

test('L6P2 routes require authentication, load its approved activity and never accept client completion flags',async t=>{
  const server=createApp({...config,progressSecret:''},{
    authenticate:async req=>{if(!req.headers.authorization)throw new ExecutionError('sign-in-required',401);return'fixture-user'},
    openActivity:async id=>({activity_id:id}),
    executeMovement:async(source,activity)=>{assert.equal(activity.activity_id,'L6P2');assert.equal(source,'int avatarX=0;');return{status:{id:3},gameState:{configId:'verified'},activityValidation:{passed:false}}},
    recordJavaResult:async()=>({attemptId:'attempt',progress:{completed:false}}),
    getLearningProgress:async()=>({completed:false,objectives:[]}),
    recordMovementInteraction:async(id,event)=>({id,event}),
  })
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close())
  const base=`http://127.0.0.1:${server.address().port}/api/activities/L6P2`,headers={authorization:'Bearer fixture','Content-Type':'application/json'}
  assert.equal((await fetch(`${base}/progress`)).status,401)
  const run=await fetch(`${base}/executions`,{method:'POST',headers,body:JSON.stringify({mainBody:'int avatarX=0;'})})
  assert.equal(run.status,200);assert.equal((await run.json()).gameState.configId,'verified')
  assert.equal((await fetch(`${base}/progress`,{method:'POST',headers,body:JSON.stringify({event:{input:'leftButton'},completed:true})})).status,400)
})

test('L6P202 keeps incomplete credit only for the same successful code version and completion survives later exploration',async()=>{
 const a={...JSON.parse(readFileSync(new URL('./fixtures/l6p202.json',import.meta.url))),is_active:true}
 const {recordMovementInteraction}=await import('../src/services/learningProgress.js')
 const f=databaseFixture(a,[{activity_id:'L6P2',status:'completed'}]),args=['fixture-user','Bearer fixture',config,f]
 const cfg={kind:'switch',codeVersion:'a'.repeat(64),configId:'version-a',initializers:{avatarX:0,avatarY:0},avatarSpeed:5,jumpHeight:50,completionReady:true,actions:{left:{enabled:true,dx:-5,dy:0,cases:['left'],credit:true},right:{enabled:true,dx:5,dy:0,cases:['right'],credit:true},up:{enabled:true,dx:0,dy:50,cases:['up'],credit:true},down:{enabled:true,dx:0,dy:0,cases:['default'],credit:true}}}
 const run=configuration=>recordJavaResult('L6P202',{status:{id:3},verifiedMovement:configuration,activityValidation:{passed:false}},...args)
 const event=(configuration,input)=>({configId:configuration.configId,input,from:{x:0,y:0},to:{x:input==='left'?-5:input==='right'?5:0,y:input==='up'?50:0}})
 await run(cfg);await recordMovementInteraction('L6P202',event(cfg,'left'),...args)
 const same={...cfg,configId:'same-source-new-run'};assert.equal((await run(same)).progress.objectives[0].complete,true)
 const changed={...cfg,configId:'changed-source',codeVersion:'b'.repeat(64)};assert.equal((await run(changed)).progress.objectives.some(o=>o.complete),false)
 await assert.rejects(recordMovementInteraction('L6P202',event(cfg,'right'),...args),{code:'invalid-interaction'})
 for(const input of ['left','right','up','down'])await recordMovementInteraction('L6P202',event(changed,input),...args)
 assert.equal((await getLearningProgress('L6P202',...args)).completed,true)
 const exploration={...cfg,configId:'exploring',codeVersion:'c'.repeat(64),completionReady:false}
 assert.equal((await run(exploration)).progress.completed,true)
 assert.equal((await recordJavaResult('L6P202',{status:{id:6}},...args)).progress.completed,true)
 assert.equal(f.attempts.length,5)
})

test('L7 uses the new Switch P2 prerequisite while completed learners retain access',()=>{
 const l7={...activity('L7P1'),prerequisite_activity_id:'L6P202'}
 const phase1=[{activity_id:'L6P101',status:'completed'},{activity_id:'L6P102',status:'completed'}]
 assert.throws(()=>ensureActivityOpen(l7,phase1),{code:'activity-locked'})
 assert.doesNotThrow(()=>ensureActivityOpen(l7,[...phase1,{activity_id:'L6P202',status:'completed'}]))
 assert.doesNotThrow(()=>ensureActivityOpen(l7,[{activity_id:'L7P1',status:'completed'}]))
})

test('ammo missions require sequential complete observed playback; failed runs invalidate pending shots and earned progress persists',async()=>{
 const a={...JSON.parse(readFileSync(new URL('./fixtures/l7p2.json',import.meta.url))),is_active:true}
 const{recordAmmoInteraction}=await import('../src/services/learningProgress.js')
 const f=databaseFixture(a,[{activity_id:'L7P1',status:'completed'}]),args=['fixture-user','Bearer fixture',config,f]
 const configuration=id=>({kind:'ammo',configId:id,loopType:id,initialAmmo:100,finalAmmo:0,firingEnabled:true,values:Array.from({length:100},(_,i)=>99-i),missionId:id,preparedAt:Date.now()-12000})
 const run=c=>recordJavaResult('L7P2',{status:{id:3},verifiedAmmo:c,activityValidation:{passed:false}},...args)
 await run(configuration('for'));assert.equal((await getLearningProgress('L7P2',...args)).objectives[0].complete,false)
 await assert.rejects(recordAmmoInteraction('L7P2',{configId:'for',count:99,elapsedMs:10000},...args),{code:'invalid-interaction'})
 await assert.rejects(recordAmmoInteraction('L7P2',{configId:'for',count:100,elapsedMs:-1},...args),{code:'invalid-interaction'})
 await recordAmmoInteraction('L7P2',{configId:'for',count:100,elapsedMs:1500},...args)
 await run(configuration('do_while'));await assert.rejects(recordAmmoInteraction('L7P2',{configId:'do_while',count:100,elapsedMs:10000},...args),{code:'invalid-interaction'})
 await run(configuration('while'));await recordJavaResult('L7P2',{status:{id:6}},...args)
 await assert.rejects(recordAmmoInteraction('L7P2',{configId:'while',count:100,elapsedMs:10000},...args),{code:'invalid-interaction'})
 for(const id of ['while','do_while']){await run(configuration(id));await recordAmmoInteraction('L7P2',{configId:id,count:100,elapsedMs:10000},...args)}
 const done=await getLearningProgress('L7P2',...args);assert.equal(done.completed,true);assert.equal(done.objectives.filter(o=>o.complete).length,3)
 assert.equal((await recordJavaResult('L7P2',{status:{id:6}},...args)).progress.completed,true)
})
