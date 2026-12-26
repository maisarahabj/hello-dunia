import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { getLearningProgress, recordVisualInteraction } from '../src/services/learningProgress.js'

const activity = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url))).find(row => row.activity_id === 'L7P1')
test('L7 requires both L6 parts, rejects invalid loop plans and saves only naturally finished missions', async () => {
  const progress = [{ activity_id: 'L6P102', status: 'completed' }]
  const db = async (path, body) => {
    if (path.startsWith('activities?')) return [activity]
    if (path.startsWith('learnerprogress?')) return structuredClone(progress)
    assert.equal(path, 'rpc/save_learning_proof')
    const proof = JSON.parse(body.proof)
    let own = progress.find(p => p.activity_id === 'L7P1')
    if (!own) { own = { activity_id: 'L7P1' }; progress.push(own) }
    own.status = proof.passed || own.status === 'completed' ? 'completed' : 'unlocked'
    own.learning_evidence = { events: proof.events, version: proof.version + 1, verified: proof.passed }
    return { saved: true }
  }
  const config = { ...executionConfig({}), progressSecret: 'isolated-loop-fixture-secret'.repeat(3) }
  const server = createApp(config, {
    authenticate: async () => 'fixture',
    getLearningProgress: (id, user, auth, cfg) => getLearningProgress(id, user, auth, cfg, { db }),
    recordVisualInteraction: (id, event, user, auth, cfg) => recordVisualInteraction(id, event, user, auth, cfg, { db }),
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/activities/L7P1/progress`
    const headers = { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' }
    const post = async event => { const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ event }) }); return { status: response.status, ...await response.json() } }
    assert.equal((await fetch(url, { headers })).status, 403)
    progress.push({ activity_id: 'L6P101', status: 'completed' })
    assert.equal((await fetch(url, { headers })).status, 200)
    const run = { kind: 'loop', loopType: 'for', start: 0, target: 3, operator: '<', update: '++' }
    assert.equal((await post({ ...run, update: '--' })).status, 400)
    assert.equal((await post({ ...run, start: 1.5 })).status, 400)
    assert.equal((await post({ ...run, target: 10, operator: '<=' })).status, 400)
    assert.equal((await post(run)).completed, false)
    assert.equal((await post({ ...run, loopType: 'while' })).completed, false)
    assert.equal((await post({ ...run, loopType: 'do_while' })).completed, false)
    assert.equal((await post({ ...run, loopType: 'do_while', start: 4 })).completed, true)
    assert.equal((await fetch(url, { headers }).then(r => r.json())).completed, true)
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)) }
})
