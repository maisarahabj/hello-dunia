import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../../client/node_modules/vite/dist/node/index.js'

test('Vite returns a specific JSON error when the execution backend is stopped', async t => {
  const root = fileURLToPath(new URL('../../client/', import.meta.url))
  const cacheDir = await mkdtemp(join(tmpdir(), 'hello-dunia-proxy-cache-'))
  const vite = await createServer({
    root, cacheDir, configFile: `${root}/vite.config.js`, logLevel: 'silent',
    // Port 9 has no HTTP backend; the Vite HTTP port itself is allocated by OS.
    server: { host: '127.0.0.1', port: 0, strictPort: true, proxy: { '/api': { target: 'http://127.0.0.1:9' } } },
  })
  t.after(async () => { await vite.close(); await rm(cacheDir, { recursive: true, force: true }) })
  await vite.listen()
  const port = vite.httpServer.address().port
  for (const path of ['/api/executions', '/api/activities/L2P2/executions', '/api/activities/L3P2/executions']) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { error: 'execution-backend-unavailable' })
  }
})
