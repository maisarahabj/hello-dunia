import { requireSupabase } from '../lib/supabaseClient.js'

export async function activityRequest(path, { body, signal } = {}) {
  const { data, error } = await requireSupabase().auth.getSession()
  if (error) throw error
  if (!data.session) throw new Error('Sign in again to continue your activity.')
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST', signal,
    headers: { Authorization: `Bearer ${data.session.access_token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const messages = {
      'activity-locked': 'Complete the prerequisite activity first.',
      'progress-not-configured': 'Progress saving is not configured on the backend.',
      'progress-unavailable': 'Progress is temporarily unavailable. Check your connection and try again.',
      'progress-save-failed': 'Progress could not be saved. Please try again.',
      'execution-backend-unavailable': 'Start the Hello Dunia backend to save progress and use Dunia Assist.',
      'assist-rate-limit': 'You are sending messages quickly. Wait a minute, then try again.',
      'assist-busy': 'Dunia Assist is still answering your last message.',
      'invalid-assist-question': 'That message could not be sent. Try a shorter question.',
    }
    const error = new Error(result.message || messages[result.error] || result.error || `Request failed (${response.status}). Please try again.`)
    error.status = response.status
    throw error
  }
  return result
}

export const getActivitySession = (activityId, signal) => activityRequest(`/api/activities/${encodeURIComponent(activityId)}/progress`, { signal })
export const recordActivityEvidence = (activityId, event, signal) => activityRequest(`/api/activities/${encodeURIComponent(activityId)}/progress`, { body: { event }, signal })
export const getAssistConversation = (activityId, signal) => activityRequest(`/api/assist?activityId=${encodeURIComponent(activityId)}`, { signal })
export const askDunia = (body, signal) => activityRequest('/api/assist', { body, signal })
export const recordAssistHint = (activityId, hintId) => activityRequest('/api/assist/hints', { body: { activityId, hintId } })
