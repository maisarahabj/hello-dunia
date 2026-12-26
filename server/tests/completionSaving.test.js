import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { getLearningProgress, recordJavaResult, recordVisualInteraction } from '../src/services/learningProgress.js'
import { HEALTH_MISSIONS } from '../../shared/healthContract.mjs'
import { CASTING_MISSIONS, convertNumber, creditConversion } from '../../client/src/worlds/world-1/level-3/phase-1/phase1Logic.js'

const reference = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url), 'utf8'))

test('a new learner can finish L2P1, L2P2, L3P1 and L3P2 and have each one saved', async t => {
  const progress = [{ activity_id: 'L1P1', status: 'completed', learning_evidence: { version: 1, events: [], verified: true } }]
  const db = async (path, body) => {
    if (path.startsWith('activities?')) return reference.filter(item => path.includes(`eq.${item.activity_id}&`)).map(item => ({ ...item, is_active: true }))
    if (path.startsWith('learnerprogress?')) return structuredClone(progress)
    const proof = JSON.parse(body.proof)
    let own = progress.find(item => item.activity_id === proof.activityId)
    if (!own) progress.push(own = { activity_id: proof.activityId, status: 'unlocked' })
    if (proof.passed) own.status = 'completed'
    own.learning_evidence = { version: proof.version + 1, events: proof.events, verified: proof.passed }
    return { saved: true }
  }
  const config = { ...executionConfig({}), perUser: 60, progressSecret: 'a'.repeat(64) }
  const inject = service => (...args) => service(...args, { db })
  const server = createApp(config, {
    authenticate: async () => 'learner', getLearningProgress: inject(getLearningProgress), recordVisualInteraction: inject(recordVisualInteraction), recordJavaResult: inject(recordJavaResult),
    executeVariables: async () => ({ status: { id: 3 }, activityValidation: { passed: true } }),
    executeHealth: async missionId => ({ status: { id: 3 }, activityValidation: { passed: true, missionId } }),
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close())
  const call = async (id, action, body) => { const response = await fetch(`http://127.0.0.1:${server.address().port}/api/activities/${id}/${action}`, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: response.status, body: await response.json() } }

  assert.equal((await call('L2P2', 'progress')).status, 403)
  let last
  for (const match of reference.find(item => item.activity_id === 'L2P1').validation_rules.required_matches) last = await call('L2P1', 'progress', { event: { kind: 'type_match', tokenId: match.token_id, slotId: match.slot_id } })
  assert.equal(last.body.completed, true)

  last = await call('L2P2', 'executions', { mainBody: 'code' })
  assert.equal(last.body.learningProgress.completed, true)

  // The browser's own mission list must agree with the server's at every step.
  let credits = {}
  for (const [input, target] of [['5', 'double'], ['6.2', 'float'], ['6.25', 'int'], ['6.25', 'int'], ['6.75', 'int']]) {
    last = await call('L3P1', 'progress', { event: { kind: 'conversion', input, target } })
    credits = creditConversion(credits, convertNumber(input, target))
    assert.deepEqual(last.body.objectives.filter(item => item.complete).map(item => item.id), Object.keys(credits))
  }
  assert.equal(last.body.completed, true); assert.equal(Object.keys(credits).length, CASTING_MISSIONS.length)

  for (const { id } of HEALTH_MISSIONS) {
    assert.notEqual(last.body.learningProgress?.completed, true)
    last = await call('L3P2', 'executions', { mainBody: id })
  }
  assert.equal(last.body.learningProgress.completed, true)
  assert.equal((await call('L3P2', 'progress')).body.completed, true)
  assert.equal((await call('L4P101', 'progress')).status, 200, 'Level 4 opens')
})
