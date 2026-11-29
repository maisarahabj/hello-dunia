import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const children = []
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    try {
      if (process.platform === 'win32') child.kill('SIGTERM')
      else process.kill(-child.pid, 'SIGTERM')
    } catch { /* Child has already stopped. */ }
  }
  process.exitCode = code
}

function start(args, directory, extraEnvironment = {}) {
  const child = spawn(process.execPath, args, {
    cwd: fileURLToPath(new URL(directory, import.meta.url)),
    stdio: 'inherit', detached: process.platform !== 'win32',
    env: { ...process.env, ...extraEnvironment },
  })
  children.push(child)
  child.on('error', error => { console.error(`Unable to start development service: ${error.code || 'unknown error'}`); stop(1) })
  child.on('exit', code => { if (!stopping) stop(code ?? 1) })
  return child
}

async function backendReady() {
  try {
    const response = await fetch('http://127.0.0.1:3001/health', { signal: AbortSignal.timeout(500) })
    const health = await response.json()
    return response.ok && health.app === 'hello-dunia-server' && health.status === 'ok'
  } catch { return false }
}

async function frontendReady() {
  try {
    const response = await fetch('http://127.0.0.1:5173/package.json', { signal: AbortSignal.timeout(500) })
    return response.ok && (await response.json()).name === 'hello-dunia-client'
  } catch { return false }
}

process.once('SIGINT', () => stop())
process.once('SIGTERM', () => stop())

try {
  if (await backendReady()) console.log('Using the existing Hello Dunia backend on port 3001.')
  else {
    // Only the backend loads server/.env.local. Vite never inherits those secrets.
    // Local development uses the same port as client/vite.config.js's /api proxy.
    start(['--watch', 'src/index.js'], '../server/', { PORT: '3001' })
    const deadline = Date.now() + 10000
    while (!stopping && !(await backendReady()) && Date.now() < deadline) await delay(100)
    if (stopping || !(await backendReady())) throw new Error('The Hello Dunia backend did not start. Check its terminal output above.')
  }
  if (await frontendReady()) console.log('Backend ready. Using the existing Hello Dunia frontend at http://127.0.0.1:5173')
  else {
    console.log('Backend ready. Starting Hello Dunia at http://127.0.0.1:5173')
    start([`${root}/client/node_modules/vite/bin/vite.js`, '--host', '127.0.0.1', '--port', '5173', '--strictPort'], '../client/')
  }
} catch (error) {
  console.error(error.message)
  stop(1)
}
