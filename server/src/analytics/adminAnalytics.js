import { loadAnalyticsSnapshot } from './dataSource.js'
import { adminDatabaseClient } from './adminDataSource.js'
import { buildAdminAnalytics } from './adminCalculations.js'
import { directoryRows, adminCsv } from './adminReports.js'
import { ExecutionError } from '../services/executionService.js'

export function createAdminAnalytics(config, options = {}) {
  let cached = null, pending = null, revision = 0
  const now = options.now ?? Date.now
  async function snapshot() {
    if (cached && cached.expires > now()) return cached.data
    if (!pending) {
      const db = options.db ?? adminDatabaseClient(config, options.fetchImpl)
      const startedRevision = revision
      pending = loadAnalyticsSnapshot(db).then(data => { if (startedRevision === revision) cached = { data, expires: now() + 15000 }; return data }).finally(() => { pending = null })
    }
    return pending
  }
  return {
    invalidate() { cached = null; revision++ },
    async read(kind, filters, userId = null) {
      // The route must verify the current admin role before every call, including exports.
      const report = buildAdminAnalytics(await snapshot(), filters, { now: now(), settings: config.adminAnalytics })
      if (kind === 'export') return adminCsv(report, filters.report, filters)
      if (kind === 'individual') {
        if (filters.phase || filters.activity) throw new ExecutionError('invalid-admin-filter', 400)
        const learner = report.learners.find(row => row.id === userId)
        if (!learner) throw new ExecutionError('learner-report-not-found', 404)
        return { generatedAt: report.generatedAt, participantId: learner.participantId, learner, report: report.individual(userId), notes: report.meta.notes }
      }
      const common = { generatedAt: report.generatedAt, filters, meta: report.meta, curriculum: report.curriculum }
      if (kind === 'learners') {
        const rows = directoryRows(report, filters), offset = (filters.page - 1) * filters.pageSize
        return { ...common, total: rows.length, page: filters.page, pageSize: filters.pageSize, learners: rows.slice(offset, offset + filters.pageSize) }
      }
      if (kind === 'activities') return { ...common, activities: report.activities, phaseComparison: report.phaseComparison }
      if (kind === 'errors') return { ...common, ...report.errors }
      return { ...common, ...report.overview, support: report.learners.filter(row => row.indicators.some(item => item.needsSupport)).slice(0, 10), recovery: report.errors.recovery }
    },
  }
}
