import { mainBodyFromSource } from '../../../../shared/variablesContract.mjs'

const errorMessages = {
  'sign-in-required': 'Your session has expired. Please sign in again.',
  'execution-rate-limit': 'You have run code several times. Wait a minute and try again.',
  'execution-capacity-limit': 'The runner is busy. Try again shortly.',
  'execution-provider-busy': 'The runner is busy. Try again shortly.',
  'source-code-too-large': 'Your program is too large to run. Use fewer than 16 KB of Java code.',
  'execution-request-timeout': 'The runner did not respond in time. Wait a moment before trying again.',
  'execution-backend-unavailable': 'The Hello Dunia backend is not running. Start the app with npm run dev from the hello-dunia folder.',
  'authentication-unavailable': 'Your sign-in could not be verified right now. Please try again shortly.',
  'authentication-not-configured': 'Sign-in verification is not configured on the backend.',
  'origin-not-allowed': 'This browser address is not configured for Java execution. Open Hello Dunia at its configured site address.',
  'execution-provider-not-configured': 'The Java runner API key is missing from the backend configuration.',
  'execution-provider-auth-failed': 'The Java service rejected the backend API credentials. Check the saved OnlineCompiler key.',
  'execution-provider-request-failed': 'The Java service rejected this request. Please try again shortly.',
  'execution-provider-unavailable': 'The backend could not connect to the Java service. Please try again shortly.',
  'invalid-execution-request': 'The editor sent an invalid execution request. Refresh this page and try again.',
  'internal-server-error': 'The backend could not process this run. Check the server terminal for the error code.',
}

export async function requestJavaExecution(sourceCode, accessToken, { signal, fetchImpl = fetch, activityId } = {}) {
  if (!accessToken) throw new Error(errorMessages['sign-in-required'])
  const variables = activityId === 'L2P2'
  const controlled = variables || activityId === 'L3P2'
  const body = controlled ? { mainBody: mainBodyFromSource(sourceCode) } : { sourceCode }
  let response
  try {
    response = await fetchImpl(controlled || activityId === 'L1P2' ? `/api/activities/${activityId}/executions` : '/api/executions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body), signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error('Cannot reach the Java runner. Check that the Hello Dunia backend is running.', { cause: error })
  }
  let result
  try { result = await response.json() }
  catch { throw new Error('The Java runner is unavailable. Check that the Hello Dunia backend is running.') }
  if (!response.ok) {
    const error = new Error(errorMessages[result.error] || 'The Java runner is unavailable. Please try again shortly.')
    error.code = result.error
    error.httpStatus = response.status
    throw error
  }
  if (!result.status || (!Number.isInteger(result.status.id) && !(controlled && result.sourceDiagnostic?.message))) throw new Error('The Java runner returned an incomplete result. Please try again.')
  return result
}
