import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { evaluateLogicEvidence } from '../../shared/logicActivities.mjs'

test('L5 authenticated progress accepts Boolean evidence, resumes it and completes only after both states', async () => {
  const events = []
  const state = () => { const result = evaluateLogicEvidence('L5P1', {}, { required_states: [true, false] }, events); return { completed: result.complete, evidence: result.validEvidence, objectives: result.objectives } }
  const server = createApp(executionConfig({}), {
    authenticate: async req => { assert.equal(req.headers.authorization, 'Bearer fixture'); return 'learner' },
    getLearningProgress: async (id, user) => { assert.equal(id, 'L5P1'); assert.equal(user, 'learner'); return state() },
    recordVisualInteraction: async (id, event, user) => { assert.equal(id, 'L5P1'); assert.equal(user, 'learner'); events.push(event); return state() },
    executeJava: async () => { throw Error('Boolean circuits must not execute Java') },
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/activities/L5P1/progress`
    const headers = { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' }
    assert.equal((await fetch(url, { headers }).then(r => r.json())).completed, false)
    for (const value of [true, true, false]) {
      const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ event: { kind: 'boolean', value } }) })
      assert.equal(response.status, 200)
      assert.equal((await response.json()).completed, value === false)
    }
    const resumed = await fetch(url, { headers }).then(r => r.json())
    assert.equal(resumed.completed, true)
    assert.equal(resumed.evidence.length, 2)
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)) }
})
