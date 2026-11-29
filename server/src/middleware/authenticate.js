import { boundedJson, ExecutionError } from '../services/executionService.js'

export async function authenticate(req, config, fetchImpl = fetch) {
  const authorization = req.headers.authorization || ''
  if (!/^Bearer [A-Za-z0-9._~-]+$/.test(authorization) || authorization.length > 8192) throw new ExecutionError('sign-in-required', 401)
  if (!config.supabaseUrl || !config.supabaseKey) throw new ExecutionError('authentication-not-configured', 503)
  let response
  try {
    response = await fetchImpl(`${config.supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
      headers: { authorization, apikey: config.supabaseKey }, signal: AbortSignal.timeout(5000), redirect: 'error',
    })
  } catch { throw new ExecutionError('authentication-unavailable', 503) }
  if (!response.ok) {
    await response.body?.cancel()
    throw new ExecutionError(response.status >= 500 || response.status === 429 ? 'authentication-unavailable' : 'sign-in-required', response.status >= 500 || response.status === 429 ? 503 : 401)
  }
  const user = await boundedJson(response, 65536)
  if (typeof user.id !== 'string' || !user.id) throw new ExecutionError('sign-in-required', 401)
  return user.id
}
