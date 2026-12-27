import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'

const origin = 'https://hello-dunia.example'
async function withServer(run) {
  let authenticated = 0
  const config = executionConfig({ DUNIA_ASSIST_PROVIDER: 'groq', EXECUTION_ALLOWED_ORIGINS: origin })
  const server = createApp(config, { authenticate: async () => { authenticated++; throw new Error('No session') } })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  try { await run(`http://127.0.0.1:${server.address().port}`, () => authenticated) }
  finally { await new Promise(resolve => server.close(resolve)) }
}

test('production health and allowed-origin errors expose CORS without bypassing authentication', async () => {
  await withServer(async (base, calls) => {
    const health = await fetch(`${base}/health`)
    assert.equal(health.status, 200)
    assert.equal((await health.json()).status, 'ok')
    assert.equal(calls(), 0)
    const response = await fetch(`${base}/api/learning-analytics`, { headers: { Origin: origin } })
    assert.equal(response.status, 500)
    assert.equal(response.headers.get('access-control-allow-origin'), origin)
    assert.equal(response.headers.get('vary'), 'Origin')
    assert.equal(calls(), 1)
    assert.equal(response.headers.get('access-control-allow-credentials'), null)
  })
})

test('preflight accepts only explicit origins, supported methods and token headers before authentication', async () => {
  await withServer(async (base, calls) => {
    const request = (extra = {}) => fetch(`${base}/api/activities/L2P2/executions`, {
      method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type', ...extra },
    })
    const allowed = await request()
    assert.equal(allowed.status, 204)
    assert.equal(allowed.headers.get('access-control-allow-origin'), origin)
    for (const headers of [{ Origin: 'https://evil.example' }, { 'Access-Control-Request-Method': 'DELETE' }, { 'Access-Control-Request-Headers': 'x-admin-role' }]) assert.equal((await request(headers)).status, 403)
    assert.equal(calls(), 0)
  })
})
