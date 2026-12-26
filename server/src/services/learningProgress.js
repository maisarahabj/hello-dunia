import { ITEM_MISSIONS, validateItemArrayState } from '../../../shared/itemArrayContract.mjs'
import {AMMO_MISSIONS,validateAmmoState} from '../../../shared/ammoContract.mjs'
import {SWITCH_MISSIONS,validateSwitchMovementState,observedSwitchMovement} from '../../../shared/switchMovementContract.mjs'
import { MOVEMENT_MISSIONS, observedMovement, validateMovementState } from '../../../shared/movementContract.mjs'
import { createHmac, randomUUID } from 'node:crypto'
import { boundedJson, ExecutionError } from './executionService.js'
import { evaluateVisualEvidence, parseConfiguration } from '../activities/phase1Validation.js'

const SUPPORTED = new Set(['L1P1', 'L1P2', 'L2P1', 'L2P2', 'L3P1', 'L3P2', 'L4P101', 'L4P102', 'L4P103', 'L4P2', 'L5P1', 'L5P2', 'L6P101', 'L6P102', 'L6P2', 'L6P202', 'L7P1', 'L7P2', 'L8P1', 'L8P2'])
const rows = value => Array.isArray(value) ? value : []

export function databaseClient(authorization, config, fetchImpl = fetch) {
  if (!config.supabaseUrl || !config.supabaseKey) throw new ExecutionError('progress-not-configured', 503)
  return async (path, body) => {
    let response
    try {
      response = await fetchImpl(`${config.supabaseUrl.replace(/\/+$/, '')}/rest/v1/${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { authorization, apikey: config.supabaseKey, 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(8000), redirect: 'error',
      })
    } catch { throw new ExecutionError('progress-unavailable', 503) }
    const result = await boundedJson(response, 1048576)
    if (!response.ok) {
      if (result.code === '40001') throw new ExecutionError('progress-conflict', 409)
      if (result.code === '42501') throw new ExecutionError('activity-locked', 403)
      throw Object.assign(new ExecutionError('progress-save-failed', response.status >= 500 ? 503 : 502), { databaseCode: result.code })
    }
    return result
  }
}

export async function loadLearningContext(activityId, userId, authorization, config, options = {}) {
  if (!SUPPORTED.has(activityId)) throw new ExecutionError('activity-unavailable', 404)
  const db = options.db || databaseClient(authorization, config, options.fetchImpl)
  const [activities, progress] = await Promise.all([
    db(`activities?activity_id=eq.${encodeURIComponent(activityId)}&select=activity_id,level_id,phase,prerequisite_activity_id,is_active,activity_type,title,task_goal,task_steps,task_desc,task_steps_json,task_desc_json,starter_code,learn_content,game_config,validation_rules`),
    db(`learnerprogress?user_id=eq.${encodeURIComponent(userId)}&select=activity_id,status,best_score,learning_evidence`),
  ])
  const activity = rows(activities)[0]
  if (!activity?.is_active) throw new ExecutionError('activity-unavailable', 404)
  return { activity, progress: rows(progress), db }
}

export function hasVerifiedCompletion(activityId, progress) {
  const own = progress.find(item => item.activity_id === activityId)
  if (activityId === 'L1P1') return own?.learning_evidence?.verified === true || progress.some(item => item.activity_id === 'L1P2' && item.status === 'completed')
  return own?.status === 'completed'
}

export function ensureActivityOpen(activity, progress) {
  const own = progress.find(item => item.activity_id === activity.activity_id)
  if (hasVerifiedCompletion(activity.activity_id, progress)) return
  const prerequisite = activity.prerequisite_activity_id
  if (prerequisite && !hasVerifiedCompletion(prerequisite, progress)) throw new ExecutionError('activity-locked', 403)
  if (activity.activity_id === 'L7P1' && !['L6P101', 'L6P102'].every(id => hasVerifiedCompletion(id, progress))) throw new ExecutionError('activity-locked', 403)
  if (activity.activity_id === 'L4P2' && !['L4P101', 'L4P102', 'L4P103'].every(id => hasVerifiedCompletion(id, progress))) throw new ExecutionError('activity-locked', 403)
  if (!prerequisite && activity.activity_id !== 'L1P1' && !['unlocked', 'completed'].includes(own?.status)) throw new ExecutionError('activity-locked', 403)
}

function evidenceState(context) {
  const own = context.progress.find(item => item.activity_id === context.activity.activity_id)
  const saved = own?.learning_evidence
  let events = rows(saved?.events)
  // Replay previously earned animal Switch credit against the new car cases.
  // New interactions are still validated strictly against current car choices.
  if (context.activity.activity_id === 'L6P102') {
    const config = parseConfiguration(context.activity.game_config)
    if (config.input?.subject === 'car') events = events.map(event => event.kind === 'switch' && Object.hasOwn(config.progression?.legacy_value_map ?? {}, event.value) ? { ...event, value: config.progression.legacy_value_map[event.value] } : event)
  }
  return { own, version: Number.isInteger(saved?.version) ? saved.version : 0, events, verified: saved?.verified === true }
}

export function progressSnapshot(context) {
  const { own, version, events, verified } = evidenceState(context)
  let objectives = []
  if (context.activity.activity_type === 'visual') {
    try { objectives = evaluateVisualEvidence(context.activity, events).objectives } catch { throw new ExecutionError('activity-configuration-invalid', 503) }
  } else if (context.activity.activity_id === 'L8P2') {
    objectives=(parseConfiguration(context.activity.validation_rules).required_missions??[]).map(m=>({id:m.id,label:m.label,complete:events.some(e=>e.kind==='item_array_mission'&&e.missionId===m.id)}))
  } else if (context.activity.activity_id === 'L7P2') {
    objectives=(parseConfiguration(context.activity.validation_rules).required_missions??[]).map(m=>({id:m.id,label:m.label,complete:events.some(e=>e.kind==='ammo_mission'&&e.missionId===m.id)}))
  } else if (context.activity.activity_id === 'L6P202') {
    const configuration=events.find(e=>e.kind==='movement_configuration')?.configuration
    objectives=Object.values(SWITCH_MISSIONS).map(id=>({id,label:(parseConfiguration(context.activity.validation_rules).required_missions??[]).find(m=>m.id===id)?.label??id,complete:events.some(e=>e.kind==='java_movement'&&e.missionId===id&&e.codeVersion===configuration?.codeVersion)}))
  } else if (context.activity.activity_id === 'L6P2') {
    objectives = Object.values(MOVEMENT_MISSIONS).map(id => ({id, label: {move_left:'Move left',move_right:'Move right',jump:'Jump'}[id], complete: events.some(e => e.kind === 'java_movement' && e.missionId === id)}))
  } else if (context.activity.activity_id === 'L3P2') {
    objectives = (parseConfiguration(context.activity.validation_rules).required_missions ?? []).map(m => ({ id: m.id, label: m.id.replaceAll('_', ' '), complete: events.some(e => e.kind === 'java_mission' && e.missionId === m.id) }))
  }
  return { completed: hasVerifiedCompletion(context.activity.activity_id, context.progress), evidence: events, objectives, status: own?.status ?? 'unlocked', version, verifiedCompletion: verified }
}

function signedProof(payload, config) {
  if (!config.progressSecret || config.progressSecret.length < 32) throw new ExecutionError('progress-not-configured', 503)
  const proof = JSON.stringify(payload)
  return { proof, signature: createHmac('sha256', config.progressSecret).update(proof).digest('hex') }
}

async function save(context, userId, config, state, { events, passed, attempt }) {
  const payload = { userId, activityId: context.activity.activity_id, version: state.version, events, passed, expiresAt: Date.now() + 120000, ...(attempt ? { attempt } : {}) }
  return context.db('rpc/save_learning_proof', signedProof(payload, config))
}

// Loads an activity only when this learner may use it, e.g. before running Java.
export async function openActivity(activityId, userId, authorization, config, options = {}) {
  const context = await loadLearningContext(activityId, userId, authorization, config, options)
  ensureActivityOpen(context.activity, context.progress)
  return context.activity
}

export async function getLearningProgress(activityId, userId, authorization, config, options = {}) {
  const context = await loadLearningContext(activityId, userId, authorization, config, options)
  ensureActivityOpen(context.activity, context.progress)
  return progressSnapshot(context)
}

export async function recordVisualInteraction(activityId, event, userId, authorization, config, options = {}) {
  if (!event || typeof event !== 'object' || Array.isArray(event) || JSON.stringify(event).length > 4096) throw new ExecutionError('invalid-interaction', 400)
  for (let retry = 0; retry < 4; retry++) {
    const context = await loadLearningContext(activityId, userId, authorization, config, options)
    ensureActivityOpen(context.activity, context.progress)
    if (context.activity.activity_type !== 'visual') throw new ExecutionError('java-execution-required', 400)
    const state = evidenceState(context)
    let evaluated, single
    try {
      evaluated = evaluateVisualEvidence(context.activity, [...state.events, event])
      single = evaluateVisualEvidence(context.activity, [event])
    } catch { throw new ExecutionError('invalid-interaction', 400) }
    // Array transitions depend on preceding contents. For other activities, a
    // malformed event must never masquerade as a successful save.
    if (activityId !== 'L8P1' && !single.validEvidence.length) throw new ExecutionError('invalid-interaction', 400)
    if (JSON.stringify(evaluated.validEvidence) === JSON.stringify(state.events) && (!evaluated.complete || hasVerifiedCompletion(activityId, context.progress))) return progressSnapshot(context)
    try {
      await save(context, userId, config, state, { events: evaluated.validEvidence, passed: evaluated.complete })
      return { ...progressSnapshot({ ...context, progress: context.progress.filter(p => p.activity_id !== activityId).concat({ activity_id: activityId, status: evaluated.complete || state.own?.status === 'completed' ? 'completed' : 'unlocked', learning_evidence: { events: evaluated.validEvidence, version: state.version + 1, verified: state.verified || evaluated.complete } }) }), objectives: evaluated.objectives }
    } catch (error) { if (error.code !== 'progress-conflict' || retry === 3) throw error }
  }
}

export async function recordJavaResult(activityId, result, userId, authorization, config, options = {}) {
  // Parser/source diagnostics are preflight feedback, not Java executions.
  // A failure of the runner itself is not the learner's attempt either.
  if (!Number.isInteger(result.status?.id) || result.outcome === 'system_error') return { progress: null, attemptId: null }
  const attemptId = randomUUID()
  for (let retry = 0; retry < 4; retry++) {
    const context = await loadLearningContext(activityId, userId, authorization, config, options)
    ensureActivityOpen(context.activity, context.progress)
    const state = evidenceState(context)
    const success = result.status.id === 3
    let events = state.events
    let passed = success && result.activityValidation?.passed === true && !result.bridgeError
    if (activityId === 'L3P2') {
      const missionId = passed && result.activityValidation?.missionId
      if (missionId && !events.some(event => event.kind === 'java_mission' && event.missionId === missionId)) events = [...events, { kind: 'java_mission', missionId }]
      const missions = parseConfiguration(context.activity.validation_rules).required_missions ?? []
      passed = missions.length > 0 && missions.every(m => events.some(e => e.kind === 'java_mission' && e.missionId === m.id))
    }
    if (['L6P2','L6P202'].includes(activityId)) {
      passed = false
      if (success && result.verifiedMovement && !result.bridgeError && !result.bridgeFailure) {
        const configuration = activityId==='L6P202'?validateSwitchMovementState(result.verifiedMovement):validateMovementState(result.verifiedMovement)
        const previous=events.find(e=>e.kind==='movement_configuration')?.configuration
        if(activityId==='L6P202'&&previous?.codeVersion!==configuration.codeVersion)events=events.filter(e=>e.kind!=='java_movement')
        events = events.filter(event => event.kind !== 'movement_configuration').concat({kind:'movement_configuration',configuration})
      }
    }
    if(activityId==='L7P2'){
      passed=false
      events=events.filter(e=>e.kind!=='ammo_configuration')
      if(success&&result.verifiedAmmo&&!result.bridgeError&&!result.bridgeFailure){
        const configuration={...validateAmmoState(result.verifiedAmmo),preparedAt:result.verifiedAmmo.preparedAt}
        events=events.concat({kind:'ammo_configuration',configuration})
      }
    }
    if(activityId==='L8P2'){
      passed=false
      if(success&&result.verifiedItemArray&&!result.bridgeError&&!result.bridgeFailure){
        const configuration=validateItemArrayState(result.verifiedItemArray.state)
        const next=ITEM_MISSIONS.find(id=>!events.some(e=>e.kind==='item_array_mission'&&e.missionId===id))
        if(next&&result.verifiedItemArray.missionId===next)events=events.concat({kind:'item_array_mission',missionId:next})
        events=events.filter(e=>e.kind!=='item_array_configuration').concat({kind:'item_array_configuration',configuration})
        passed=ITEM_MISSIONS.every(id=>events.some(e=>e.kind==='item_array_mission'&&e.missionId===id))
      }
    }
    const compilation = result.outcome ? result.outcome === 'compilation_error' : result.status.id === 6
    const attempt = {
      id: attemptId,
      status: success ? 'success' : compilation ? 'compile_error' : 'runtime_error',
      errorType: success ? null : compilation ? 'compilation' : result.outcome === 'execution_limit' ? 'limit' : 'runtime',
      executionTimeMs: Number.isFinite(Number(result.time)) && result.time != null ? Math.max(0, Math.round(Number(result.time) * 1000)) : null,
      passed: success && result.activityValidation?.passed === true && !result.bridgeError,
      ...result.record,
    }
    try {
      await save(context, userId, config, state, { events, passed, attempt })
      return { attemptId, progress: { ...progressSnapshot({ ...context, progress: context.progress.filter(p => p.activity_id !== activityId).concat({ activity_id: activityId, status: passed || state.own?.status === 'completed' ? 'completed' : 'unlocked', learning_evidence: { events, version: state.version + 1, verified: state.verified || passed } }) }) } }
    } catch (error) { if (error.code !== 'progress-conflict' || retry === 3) throw error }
  }
}

// Observed actions are tied to the last configuration verified by real Java.
// They update evidence without fabricating another compiler execution attempt.
export async function recordMovementInteraction(activityId, event, userId, authorization, config, options = {}) {
  if (!['L6P2','L6P202'].includes(activityId) || !event || typeof event !== 'object' || JSON.stringify(event).length > 4096) throw new ExecutionError('invalid-interaction',400)
  for (let retry=0;retry<4;retry++) {
    const context=await loadLearningContext(activityId,userId,authorization,config,options)
    ensureActivityOpen(context.activity,context.progress)
    const state=evidenceState(context)
    const verified=state.events.find(e=>e.kind==='movement_configuration')?.configuration
    if (!verified || verified.configId !== event.configId || !(activityId==='L6P202'?observedSwitchMovement(verified,event):observedMovement(verified,event))) throw new ExecutionError('invalid-interaction',400)
    const switchMode=activityId==='L6P202',missions=switchMode?SWITCH_MISSIONS:MOVEMENT_MISSIONS
    const missionId=missions[event.input]
    if(state.events.some(e=>e.kind==='java_movement'&&e.missionId===missionId)) return progressSnapshot(context)
    const events=state.events.concat({kind:'java_movement',missionId,configId:verified.configId,...(switchMode?{codeVersion:verified.codeVersion}:{})})
    const passed=(!switchMode||verified.completionReady)&&Object.values(missions).every(id=>events.some(e=>e.kind==='java_movement'&&e.missionId===id))
    try {
      await save(context,userId,config,state,{events,passed})
      return progressSnapshot({...context,progress:context.progress.filter(p=>p.activity_id!==activityId).concat({activity_id:activityId,status:passed||state.own?.status==='completed'?'completed':'unlocked',learning_evidence:{events,version:state.version+1,verified:state.verified||passed}})})
    }catch(error){if(error.code!=='progress-conflict'||retry===3)throw error}
  }
}

export async function recordAmmoInteraction(activityId,event,userId,authorization,config,options={}){
 if(activityId!=='L7P2'||!event||typeof event!=='object'||JSON.stringify(event).length>4096)throw new ExecutionError('invalid-interaction',400)
 for(let retry=0;retry<4;retry++){
  const context=await loadLearningContext(activityId,userId,authorization,config,options);ensureActivityOpen(context.activity,context.progress)
  const state=evidenceState(context),verified=state.events.find(e=>e.kind==='ammo_configuration')?.configuration
  if(!verified||verified.configId!==event.configId)throw new ExecutionError('invalid-interaction',400)
  const playback=validateAmmoState(verified),missionId=playback.missionId
  if(!missionId||event.count!==playback.values.length||playback.initialAmmo!==100||playback.finalAmmo!==0||playback.values.length!==100||!playback.firingEnabled||!Number.isFinite(event.elapsedMs)||event.elapsedMs<0)throw new ExecutionError('invalid-interaction',400)
  if(state.events.some(e=>e.kind==='ammo_mission'&&e.missionId===missionId))return progressSnapshot(context)
  const next=AMMO_MISSIONS.find(id=>!state.events.some(e=>e.kind==='ammo_mission'&&e.missionId===id))
  if(next!==missionId)throw new ExecutionError('invalid-interaction',400)
  const events=state.events.concat({kind:'ammo_mission',missionId,configId:verified.configId}),passed=AMMO_MISSIONS.every(id=>events.some(e=>e.kind==='ammo_mission'&&e.missionId===id))
  try{await save(context,userId,config,state,{events,passed});return progressSnapshot({...context,progress:context.progress.filter(p=>p.activity_id!==activityId).concat({activity_id:activityId,status:passed||state.own?.status==='completed'?'completed':'unlocked',learning_evidence:{events,version:state.version+1,verified:state.verified||passed}})})}catch(error){if(error.code!=='progress-conflict'||retry===3)throw error}
 }
}
