import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { ExecutionError } from '../src/services/executionService.js'
import { getLearningProgress, recordVisualInteraction } from '../src/services/learningProgress.js'

const reference = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url)))
test('L6 authenticates, enforces IF before SWITCH, persists distinct branches/cases and preserves completion', async () => {
  const progress = [{ activity_id: 'L5P1', status: 'completed' }]
  const db = async (path, body) => {
    if (path.startsWith('activities?')) return reference.filter(row => path.includes(`eq.${row.activity_id}&`))
    if (path.startsWith('learnerprogress?')) return structuredClone(progress)
    assert.equal(path, 'rpc/save_learning_proof')
    const proof = JSON.parse(body.proof)
    let own = progress.find(row => row.activity_id === proof.activityId)
    if (!own) { own = { activity_id: proof.activityId }; progress.push(own) }
    own.status = own.status === 'completed' || proof.passed ? 'completed' : 'unlocked'
    own.learning_evidence = { events: proof.events, version: proof.version + 1, verified: proof.passed || own.learning_evidence?.verified }
    return { saved: true }
  }
  const config = { ...executionConfig({}), progressSecret: 'fixture-only-secret'.repeat(4) }
  const server = createApp(config, {
    authenticate: async req => { if (!req.headers.authorization) throw new ExecutionError('sign-in-required', 401); return 'fixture' },
    getLearningProgress: (id, user, auth, cfg) => getLearningProgress(id, user, auth, cfg, { db }),
    recordVisualInteraction: (id, event, user, auth, cfg) => recordVisualInteraction(id, event, user, auth, cfg, { db }),
    executeJava: async () => { throw Error('L6 visual activities do not execute Java') },
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  try {
    const url = id => `http://127.0.0.1:${server.address().port}/api/activities/${id}/progress`
    const headers = { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' }
    const submit = async (id, event) => {
      const response = await fetch(url(id), { method: 'POST', headers, body: JSON.stringify({ event }) })
      return { status: response.status, ...await response.json() }
    }
    assert.equal((await fetch(url('L6P101'))).status, 401)
    assert.equal((await fetch(url('L6P102'), { headers })).status, 403)
    assert.equal((await submit('L6P102', { kind: 'switch', value: 'cat' })).status, 403)
    assert.equal((await submit('L6P101', { kind: 'conditional', colour: 'invalid' })).status, 400)
    for (const colour of ['blue', 'blue']) assert.equal((await submit('L6P101', { kind: 'conditional', colour })).completed, false)
    assert.equal((await submit('L6P101', { kind: 'conditional', colour: 'red' })).completed, true)
    const resumed = await fetch(url('L6P101'), { headers }).then(r => r.json())
    assert.equal(resumed.evidence.length, 2)
    assert.equal(resumed.completed, true)
    assert.equal((await fetch(url('L6P102'), { headers })).status, 200)
    for (const value of ['cat', 'cat']) assert.equal((await submit('L6P102', { kind: 'switch', value })).completed, false)
    assert.equal((await submit('L6P102', { kind: 'switch', value: 'candle' })).completed, true)
    assert.equal((await submit('L6P102', { kind: 'switch', value: 'duck' })).completed, true)
    assert.equal((await submit('L6P102', { kind: 'switch', value: 'tree' })).completed, true)
    assert.equal((await fetch(url('L6P102'), { headers }).then(r => r.json())).completed, true)
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)) }
})
