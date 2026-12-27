import { ExecutionError } from '../services/executionService.js'

export const ADMIN_EXPORTS = ['overall_summary', 'learner_summary', 'individual_learner_report', 'activity_analysis', 'error_analysis', 'progression_matrix', 'phase_comparison']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function adminFilters(url) {
  const params = new URL(url, 'http://localhost').searchParams
  const allowed = ['range', 'world', 'level', 'phase', 'activity', 'search', 'sort', 'direction', 'page', 'pageSize', 'includeExcluded', 'learner']
  if ([...params.keys()].some(key => !allowed.includes(key) || params.getAll(key).length !== 1)) throw new ExecutionError('invalid-admin-filter', 400)
  const value = name => params.get(name) || ''
  const filters = { range: value('range') || 'all', world: value('world'), level: value('level'), phase: value('phase'), activity: value('activity'), search: value('search').trim(), sort: value('sort') || 'name', direction: value('direction') || 'asc', page: Number(value('page') || 1), pageSize: Number(value('pageSize') || 20), includeExcluded: value('includeExcluded') === 'true', learner: value('learner') }
  if (!['all', '7d', '30d'].includes(filters.range) || !['', '1', '2'].includes(filters.phase) || !['name', 'completion', 'runs', 'lastInteraction', 'daysSince', 'status'].includes(filters.sort) || !['asc', 'desc'].includes(filters.direction) || filters.search.length > 100 || !Number.isInteger(filters.page) || filters.page < 1 || !Number.isInteger(filters.pageSize) || filters.pageSize < 1 || filters.pageSize > 100 || (value('includeExcluded') && !['true', 'false'].includes(value('includeExcluded'))) || (filters.learner && !UUID.test(filters.learner)) || [filters.world, filters.level, filters.activity].some(item => item && !/^[A-Za-z0-9_-]{1,40}$/.test(item))) throw new ExecutionError('invalid-admin-filter', 400)
  return filters
}

export function directoryRows(report, filters) {
  const rows = report.learners.filter(row => !filters.search || [row.name, row.id, row.participantId].some(value => value.toLowerCase().includes(filters.search.toLowerCase())))
  const get = row => ({ name: row.name.toLowerCase(), completion: row.completion, runs: row.stats.total, lastInteraction: row.lastInteractionAt ? Date.parse(row.lastInteractionAt) : null, daysSince: row.daysSince, status: row.status })[filters.sort || 'name']
  return rows.toSorted((a, b) => {
    const first = get(a), second = get(b)
    if (first == null && second != null) return 1
    if (second == null && first != null) return -1
    const compared = typeof first === 'number' && typeof second === 'number' ? first - second : String(first ?? '').localeCompare(String(second ?? ''))
    return compared * (filters.direction === 'desc' ? -1 : 1) || a.participantId.localeCompare(b.participantId)
  })
}

// Quote every value, and neutralise formula prefixes even after leading whitespace
// or Unicode compatibility characters. Never export user names, UUIDs or tokens.
export function csvCell(value) {
  let text = value == null ? '' : String(value)
  if (/^[\s\u0000-\u001f\u007f]*[=+\-@]/u.test(text.normalize('NFKC')) || /^[\t\r\n]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}
const csvLine = row => row.map(csvCell).join(',')
export function adminCsv(report, name, filters) {
  if (!ADMIN_EXPORTS.includes(name)) throw new ExecutionError('admin-report-not-found', 404)
  const learners = directoryRows(report, filters)
  let headers, rows
  if (name === 'overall_summary') {
    headers = ['metric', 'value']
    const { stats, funnel, trend, ...overview } = report.overview
    rows = [...Object.entries(overview), ...Object.entries(stats).filter(([, value]) => typeof value !== 'object').map(([key, value]) => [`execution_${key}`, value]), ...Object.entries(report.errors.recovery).map(([key, value]) => [`recovery_${key}`, value])]
  } else if (name === 'learner_summary') {
    headers = ['participant_id', 'completed_activities', 'required_activities', 'completion_percent', 'progression_status', 'code_runs', 'execution_success_percent', 'validation_pass_percent', 'last_activity', 'last_interaction_at', 'days_since_interaction', 'latest_execution_outcome', 'support_indicators']
    rows = learners.map(row => [row.participantId, row.completed, row.required, row.completion, row.status, row.stats.total, row.stats.successRate, row.stats.validationRate, row.lastActivityId, row.lastInteractionAt, row.daysSince, row.latestOutcome, row.indicators.map(item => item.title).join('; ')])
  } else if (name === 'individual_learner_report') {
    if (filters.phase || filters.activity) throw new ExecutionError('invalid-admin-filter', 400)
    const learner = report.learners.find(row => row.id === filters.learner)
    if (!learner) throw new ExecutionError('learner-report-not-found', 404)
    const individual = report.individual(learner.id)
    headers = ['participant_id', 'section', 'item', 'value', 'completed', 'total']
    rows = [ ...['completed', 'total', 'percentage', 'xp', 'rank'].map(key => [learner.participantId, 'overview', key, individual.overview[key]]), ...['total', 'successful', 'validationPasses', 'compilationErrors', 'runtimeErrors', 'successRate', 'validationRate'].map(key => [learner.participantId, 'executions', key, individual.stats[key]]), ...individual.concepts.map(row => [learner.participantId, 'concept', row.title, row.status, row.phases.reduce((sum, phase) => sum + phase.completed, 0), row.phases.reduce((sum, phase) => sum + phase.total, 0)]), ...individual.achievements.map(row => [learner.participantId, 'achievement', row.name, row.earned ? 'earned' : 'locked']), ...learner.indicators.map(row => [learner.participantId, 'support', row.title, row.evidence]) ]
  } else if (name === 'activity_analysis') {
    headers = ['activity', 'title', 'dunia', 'level', 'phase', 'learners_started', 'learners_completed', 'completion_percent_among_starters', 'eligible_runs', 'coding_learners', 'average_attempts', 'execution_success_percent', 'validation_pass_percent', 'compilation_error_percent', 'runtime_error_percent', 'inactive_learners_last_here', 'hotspot', 'supporting_indicators', 'common_errors']
    rows = report.activities.map(row => [row.id, row.title, row.worldId, row.levelId, row.phase, row.started, row.completed, row.completionRate, row.stats.total, row.codingLearners, row.averageAttempts, row.stats.successRate, row.stats.validationRate, row.compilationErrorRate, row.runtimeErrorRate, row.inactiveLastAccess, row.hotspot, row.hotspotEvidence.join('; '), row.commonErrors.map(error => `${error.category}: ${error.count}`).join('; ')])
  } else if (name === 'error_analysis') {
    headers = ['activity', 'title', 'dunia', 'level', 'error_kind', 'error_category', 'count', 'learners']
    rows = report.errors.categories.map(row => [row.activityId, row.title, row.worldId, row.levelId, row.kind, row.category, row.count, row.learners])
  } else if (name === 'progression_matrix') {
    const columns = report.curriculum.activities.filter(row => (!filters.world || row.worldId === filters.world) && (!filters.level || row.levelId === filters.level) && (!filters.phase || row.phase === Number(filters.phase)) && (!filters.activity || row.id === filters.activity))
    headers = ['participant_id', ...columns.map(row => `${row.id}: ${row.title}`)]
    rows = learners.map(row => [row.participantId, ...columns.map(column => row.heatmap.find(cell => cell.activityId === column.id)?.state ?? 'unavailable')])
  } else {
    headers = ['level', 'title', 'dunia', 'same_eligible_cohort', 'phase1_required', 'phase2_required', 'phase1_completed', 'phase2_completed', 'phase1_percent', 'phase2_percent', 'completion_gap_percentage_points', 'both_completed', 'subsequently_completed_phase2', 'chronology_unavailable', 'subsequent_phase2_percent_of_phase1_completers']
    rows = report.phaseComparison.map(row => [row.id, row.title, row.worldId, row.cohort, row.phase1Activities, row.phase2Activities, row.phase1Completed, row.phase2Completed, row.phase1Rate, row.phase2Rate, row.gap, row.bothCompleted, row.subsequentCompleted, row.unknownChronology, row.subsequentRate])
  }
  const metadata = { report: name, generated_at: report.generatedAt, range: filters.range, world: filters.world, level: filters.level, phase: filters.phase, activity: filters.activity, search_applied: Boolean(filters.search), include_configured_test_accounts: filters.includeExcluded, identifiers: 'pseudonymous participant IDs; names and user UUIDs omitted' }
  return '\ufeff' + [csvLine(['report_metadata', 'value']), ...Object.entries(metadata).map(csvLine), '', csvLine(headers), ...rows.map(csvLine)].join('\r\n') + '\r\n'
}
