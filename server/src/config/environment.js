import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

// Resolve relative to this module, so starting from the project root also works.
export function readEnvironmentFile(url) {
  try { return parseEnv(readFileSync(url, 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error }
}

export function loadEnvironment() {
  const values = {
    ...readEnvironmentFile(new URL('../../.env', import.meta.url)),
    ...readEnvironmentFile(new URL('../../.env.local', import.meta.url)),
  }
  // Explicit deployment environment takes precedence over files.
  for (const [key, value] of Object.entries(values)) process.env[key] ??= value
}
