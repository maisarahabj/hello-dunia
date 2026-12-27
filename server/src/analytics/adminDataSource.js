import { boundedJson, ExecutionError } from '../services/executionService.js'

export function adminDatabaseClient(config, fetchImpl = fetch) {
  const key = config.supabaseAdminKey
  // Reject accidentally configured publishable/anon keys, rather than reporting
  // an empty population through RLS as though it were a complete dataset.
  let legacyServiceRole = false
  if (typeof key === 'string' && key.startsWith('eyJ')) {
    try { legacyServiceRole = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role === 'service_role' } catch { /* Invalid configured key. */ }
  }
  if (!config.supabaseUrl || !(typeof key === 'string' && key.startsWith('sb_secret_') || legacyServiceRole)) throw new ExecutionError('admin-reports-not-configured', 503)
  return async path => {
    if (!/^(profiles|worlds|levels|activities|learnerprogress|executionattempts)\?/.test(path)) throw new ExecutionError('admin-read-not-allowed', 403)
    let response
    try {
      response = await fetchImpl(`${config.supabaseUrl.replace(/\/+$/, '')}/rest/v1/${path}`, {
        method: 'GET', headers: { apikey: key, ...(legacyServiceRole ? { Authorization: `Bearer ${key}` } : {}), Accept: 'application/json' },
        signal: AbortSignal.timeout(10000), redirect: 'error',
      })
    } catch { throw new ExecutionError('admin-reports-unavailable', 503) }
    if (!response.ok) { await response.body?.cancel(); throw new ExecutionError('admin-reports-unavailable', 503) }
    return boundedJson(response, 1048576)
  }
}
