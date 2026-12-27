import { loadAnalyticsSnapshot } from './dataSource.js'
import { databaseClient } from '../services/learningProgress.js'
import { ExecutionError } from '../services/executionService.js'
import { buildAnalytics } from './calculations.js'

export function analyticsFilters(url) {
  const params = new URL(url, 'http://localhost').searchParams
  if ([...params.keys()].some(key => !['range', 'world', 'concept'].includes(key)) || [...params.keys()].some(key => params.getAll(key).length !== 1)) throw new ExecutionError('invalid-analytics-filter', 400)
  const range = params.get('range') || 'all', world = params.get('world') || '', concept = params.get('concept') || ''
  if (!['all', '7d', '30d'].includes(range) || (world && !/^[A-Za-z0-9_-]{1,40}$/.test(world)) || (concept && !/^[A-Za-z0-9_-]{1,40}$/.test(concept))) throw new ExecutionError('invalid-analytics-filter', 400)
  return { range, world, concept }
}

export function createLearningAnalytics(config, options = {}) {
  const cache = new Map(), pending = new Map(), revisions = new Map()
  const now = options.now ?? Date.now
  const load = (userId, authorization) => loadAnalyticsSnapshot(options.db ?? databaseClient(authorization, config, options.fetchImpl), { userId })
  return {
    invalidate(userId) { cache.delete(userId); revisions.set(userId, (revisions.get(userId) ?? 0) + 1) },
    async get(userId, authorization, filters = { range: 'all' }) {
      let saved = cache.get(userId)
      if (!saved || saved.expires <= now()) {
        const revision = revisions.get(userId) ?? 0, key = `${userId}:${revision}`
        let loading = pending.get(key)
        if (!loading) { loading = load(userId, authorization); pending.set(key, loading) }
        let snapshot
        try { snapshot = await loading } finally { if (pending.get(key) === loading) pending.delete(key) }
        saved = { snapshot, expires: now() + 15000 }
        if ((revisions.get(userId) ?? 0) === revision) cache.set(userId, saved)
        if (cache.size > 100) cache.delete(cache.keys().next().value)
      }
      return buildAnalytics(saved.snapshot, userId, { filters, now: now(), settings: options.settings ?? config.analytics })
    },
  }
}
