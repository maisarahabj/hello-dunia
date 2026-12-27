import { activityRequest } from '../../services/activitySessionService.js'
import { learningRevision } from './analyticsEvents.js'
const saved = new Map(), pending = new Map()

export function loadLearningAnalytics(userId, filters = {}) {
  const query = new URLSearchParams({ range: filters.range || 'all', ...(filters.world ? { world: filters.world } : {}), ...(filters.concept ? { concept: filters.concept } : {}) })
  const key = `${userId}:${learningRevision()}:${query}`
  const hit = saved.get(key)
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.data)
  if (pending.has(key)) return pending.get(key)
  const request = activityRequest(`/api/learning-analytics?${query}`).then(data => {
    saved.set(key, { data, expires: Date.now() + 15000 })
    if (saved.size > 50) saved.delete(saved.keys().next().value)
    return data
  }).finally(() => pending.delete(key))
  pending.set(key, request)
  return request
}

export function analyticsLayoutData(data) {
  if (!data) return null
  return {
    profile: { displayName: data.overview.displayName },
    worlds: data.worlds.map(row => ({ worldId: row.id, title: row.title, isActive: row.active })),
    levels: data.concepts.map(row => ({ levelId: row.id, worldId: row.worldId, title: row.title, isActive: row.active })),
    activities: data.activities.map(row => ({ activity_id: row.id, level_id: row.levelId, phase: row.phase, is_active: row.active })),
    progress: data.activities.filter(row => row.available || row.completed).map(row => ({ activityId: row.id, status: row.completed ? 'completed' : 'unlocked' })),
  }
}
