import test from 'node:test'
import assert from 'node:assert/strict'
import { formatStat, statsHeartFill, statsHud, validateStatsState, visibleCoins } from '../../shared/arithmeticContract.mjs'
import { requestJavaExecution } from '../src/features/editor/executionClient.js'

test('L4P2 hearts and coins render decimals and clamp only the drawing', () => {
  assert.deepEqual(statsHud({ hud: { initial_health: 2.5, initial_coins: 8, heart_count: 10 } }), { health: 2.5, coins: 8, heartCount: 10, maxCoins: 10 })
  assert.deepEqual([0, 1, 2, 3].map(index => statsHeartFill(2.5, index)), [1, 1, .5, 0])
  assert.equal(statsHeartFill(250, 9), 1)
  assert.equal(visibleCoins(250), 10); assert.equal(visibleCoins(0), 0)
  assert.equal(formatStat(3.5), '3.5'); assert.equal(formatStat(8 / 3), '2.67'); assert.equal(formatStat(250), '250')
})

test('L4P2 rejects negative or malformed stats before they reach the game', () => {
  const state = { health: 2.5, coins: 8, newHealth: 3.5, newCoins: 7 }
  assert.deepEqual(validateStatsState(state), state)
  for (const bad of [{ newHealth: -1 }, { newCoins: -1 }, { newHealth: Infinity }, { newCoins: 7.5 }, { newCoins: '7' }, { extra: 1 }]) assert.throws(() => validateStatsState({ ...state, ...bad }))
})

test('L4P2 sends the editor snippet unchanged to its own route', async () => {
  const code = 'double health = 2.5;\nint coins = 8;'
  await requestJavaExecution(code, 'session', { activityId: 'L4P2', fetchImpl: async (url, options) => {
    assert.equal(url, '/api/activities/L4P2/executions'); assert.deepEqual(JSON.parse(options.body), { mainBody: code })
    return new Response(JSON.stringify({ status: { id: 3 } }))
  } })
})
