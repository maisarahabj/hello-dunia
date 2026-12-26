import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ExecutionError } from '../services/executionService.js'

const helpers = new Map()
function command(program, args, { input, signal, timeout = 12000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ['pipe', 'pipe', 'pipe'], signal, timeout })
    let output = '', errors = ''
    child.stdout.on('data', chunk => { output += chunk; if (output.length > 16384) child.kill() })
    child.stderr.on('data', chunk => { errors += chunk; if (errors.length > 16384) child.kill() })
    child.stdin.on('error', () => {})
    child.once('error', reject)
    child.once('close', code => code === 0 ? resolve(output) : reject(new Error('Java analysis helper failed.')))
    child.stdin.end(input)
  })
}

// Compile only the trusted parser helper once per helper source revision.
// Learner code is still parsed/type-checked here, and executed by the remote runner.
export async function analyseJava(helperName, source, signal, errorCode, mode = '') {
  try {
    if (!['BooleanSource', 'MovementSource', 'AmmoSource', 'ItemArraySource'].includes(helperName)) throw new Error('Unknown helper')
    signal?.throwIfAborted()
    const path = fileURLToPath(new URL(`../../java/${helperName}.java`, import.meta.url))
    const helperSource = await readFile(path)
    const fingerprint = createHash('sha256').update(helperSource).digest('hex')
    const key = `${helperName}:${fingerprint}`
    let helper = helpers.get(key)
    if (!helper) {
      helper = { cache: new Map(), ready: null }
      helper.ready = (async () => {
        const directory = await mkdtemp(join(tmpdir(), `dunia-${helperName}-`))
        try { await command('javac', ['--release', '17', '-proc:none', '-d', directory, path], { timeout: 20000 }) }
        catch (error) { await rm(directory, { recursive: true, force: true }); throw error }
        return directory
      })()
      helpers.set(key, helper)
      helper.ready.catch(() => helpers.delete(key))
    }
    const directory = await helper.ready
    signal?.throwIfAborted()
    const sourceKey = createHash('sha256').update(mode).update('\0').update(source).digest('hex')
    if (helper.cache.has(sourceKey)) return helper.cache.get(sourceKey)
    const output = await command('java', ['-cp', directory, helperName, mode], { input: source, signal })
    signal?.throwIfAborted()
    // Cache source-analysis metadata only, never runtime values or Java results.
    if (helper.cache.size >= 64) helper.cache.delete(helper.cache.keys().next().value)
    helper.cache.set(sourceKey, output)
    return output
  } catch {
    if (signal?.aborted) throw new ExecutionError('execution-request-cancelled', 499)
    throw new ExecutionError(errorCode, 503)
  }
}
