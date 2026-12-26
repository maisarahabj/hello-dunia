import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { arrayAction } from '../../shared/logicActivities.mjs'
import { getLearningProgress, recordVisualInteraction } from '../src/services/learningProgress.js'

const activity = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url))).find(row => row.activity_id === 'L8P1')
test('L8 requires L7, replays array actions and completes after fill, find and a different replacement', async () => {
  const progress = [{ activity_id: 'L6P101', status: 'completed' }]
  const db = async (path, body) => {
    if (path.startsWith('activities?')) return [activity]
    if (path.startsWith('learnerprogress?')) return structuredClone(progress)
    assert.equal(path, 'rpc/save_learning_proof')
    const proof = JSON.parse(body.proof)
    let own = progress.find(p => p.activity_id === 'L8P1')
    if (!own) { own = { activity_id: 'L8P1' }; progress.push(own) }
    own.status = proof.passed || own.status === 'completed' ? 'completed' : 'unlocked'
    own.learning_evidence = { events: proof.events, version: proof.version + 1, verified: proof.passed }
    return { saved: true }
  }
  const config = { ...executionConfig({}), progressSecret: 'isolated-array-fixture-secret'.repeat(3) }
  const server = createApp(config, {
    authenticate: async () => 'fixture',
    getLearningProgress: (id, user, auth, cfg) => getLearningProgress(id, user, auth, cfg, { db }),
    recordVisualInteraction: (id, event, user, auth, cfg) => recordVisualInteraction(id, event, user, auth, cfg, { db }),
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/activities/L8P1/progress`
    const headers = { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' }
    const post = async event => { const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ event }) }); return { status: response.status, ...await response.json() } }
    assert.equal((await fetch(url, { headers })).status, 403)
    progress.push({ activity_id: 'L7P1', status: 'completed' })
    assert.equal((await fetch(url, { headers })).status, 200)
    let values = activity.game_config.array.initial_values
    const act = async (action, index, value) => {
      const event = arrayAction(values, action, index, value, activity.game_config)
      values = event.values
      return post(event)
    }
    const forged = { kind: 'array', action: 'fill', index: 0, value: 'pig', previousValue: null, values: Array(5).fill('pig') }
    assert.equal((await post(forged)).evidence.length, 0)
    for (const animal of ['pig', 'dog', 'penguin', 'duck', 'cat']) assert.equal((await act('fill', undefined, animal)).completed, false)
    // A reload or CLEAR empties the slots; earned objectives stay and later actions still count.
    const cleared = await act('clear')
    assert.deepEqual(cleared.evidence.at(-1).values, [null, null, null, null, null])
    assert.equal(cleared.objectives.find(item => item.id === 'fill').complete, true)
    for (const animal of ['pig', 'dog', 'penguin', 'duck', 'cat']) assert.equal((await act('fill', undefined, animal)).completed, false)
    assert.equal((await act('find', 2)).completed, false)
    assert.equal((await act('replace', 2, 'penguin')).completed, false)
    assert.equal((await act('replace', 2, 'dinosaur')).completed, true)
    const saved = await fetch(url, { headers }).then(r => r.json())
    assert.equal(saved.completed, true)
    assert.deepEqual(saved.evidence.at(-1).values, ['pig', 'dog', 'dinosaur', 'duck', 'cat'])
    assert.equal((await act('clear')).completed, true)
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)) }
})
