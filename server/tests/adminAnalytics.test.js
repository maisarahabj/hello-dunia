import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { buildAdminAnalytics } from '../src/analytics/adminCalculations.js'
import { adminFilters, adminCsv, csvCell, directoryRows, ADMIN_EXPORTS } from '../src/analytics/adminReports.js'
import { adminDatabaseClient } from '../src/analytics/adminDataSource.js'
import { createAdminAnalytics } from '../src/analytics/adminAnalytics.js'
import { requireAdmin } from '../src/middleware/requireAdmin.js'
import { pagedAnalyticsRead } from '../src/analytics/dataSource.js'
import { createApp } from '../src/app.js'
import { ExecutionError } from '../src/services/executionService.js'
import { executionConfig } from '../src/config/executionConfig.js'

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', C = '33333333-3333-4333-8333-333333333333', ADMIN = '99999999-9999-4999-8999-999999999999'
const now = Date.parse('2026-12-27T12:00:00Z')
const filters = extra => adminFilters('/api/admin/learning-analytics?' + new URLSearchParams(extra))
const profile = (user_id, display_name, role = 'learner') => ({ user_id, display_name, role })
const completed = (user_id, activity_id, date = '2026-12-02T12:00:00Z') => ({ user_id, activity_id, status: 'completed', completed_at: date, last_accessed_at: date, learning_evidence: { version: 1, verified: true, events: [] } })
const attempt = (id, user_id, status, passed = false, extra = {}) => ({ attempt_id: id, user_id, activity_id: 'L2P2', execution_status: status, passed_validation: passed, attempted_at: `2026-12-10T12:00:0${id}Z`, error_type: status === 'compile_error' ? 'compilation' : status === 'runtime_error' ? 'runtime' : null, ...extra })
function fixture() {
  return {
    profiles: [profile(A, 'Ada Person'), profile(B, 'Grace Person'), profile(C, 'New Person'), profile(ADMIN, 'Admin Person', 'admin')],
    worlds: [{ world_id: 'W1', title: 'Basics', sequence_no: 1, is_active: true }, { world_id: 'W3', title: 'OOP', sequence_no: 3, is_active: false }],
    levels: [{ level_id: 'L1', world_id: 'W1', title: 'First Output', sequence_no: 1, is_active: true }, { level_id: 'L2', world_id: 'W1', title: 'Variables', sequence_no: 2, is_active: true }, { level_id: 'L9', world_id: 'W3', title: 'Objects', sequence_no: 1, is_active: false }],
    activities: [['L1P1', 'L1', 1, null, 1], ['L2P1', 'L2', 1, 'L1P1', 1], ['L2P102', 'L2', 1, 'L2P1', 2], ['L2P2', 'L2', 2, 'L2P102', 3], ['L9P1', 'L9', 1, null, 1]].map(([activity_id, level_id, phase, prerequisite_activity_id, sequence_no]) => ({ activity_id, level_id, phase, prerequisite_activity_id, sequence_no, activity_type: 'code', title: activity_id, is_active: level_id !== 'L9', game_config: { secret: 'HIDDEN-CONFIG' }, validation_rules: { secret: 'HIDDEN-ANSWER' } })),
    progress: [completed(A, 'L1P1'), completed(A, 'L2P1'), { user_id: A, activity_id: 'L2P102', status: 'unlocked', last_accessed_at: '2026-12-02T12:00:00Z', learning_evidence: { version: 1, events: [{ kind: 'practice' }] } }, completed(B, 'L1P1'), completed(B, 'L2P1'), completed(B, 'L2P102'), completed(B, 'L2P2', '2026-12-11T12:00:00Z'), completed(ADMIN, 'L1P1'), { user_id: C, activity_id: 'L1P1', status: 'unlocked', attempts_count: 0, last_accessed_at: '2026-12-27T11:00:00Z' }],
    attempts: [attempt('1', A, 'compile_error'), attempt('2', A, 'compile_error'), attempt('3', A, 'compile_error'), attempt('4', B, 'success', true), attempt('5', ADMIN, 'success', true), attempt('6', A, 'runtime_error', false, { error_type: 'provider_unavailable' })],
  }
}
const build = (data = fixture(), extra = {}, settings) => buildAdminAnalytics(data, filters(extra), { now, settings })

test('population excludes admins and derives aggregate rates and separate average completions', () => {
  const report = build()
  assert.equal(report.overview.registeredLearners, 3)
  assert.equal(report.overview.startedLearners, 2)
  assert.equal(report.overview.completedLearners, 1)
  assert.equal(report.overview.averageCompletion, 50)
  assert.equal(report.overview.averageStartedCompletion, 75)
  assert.equal(report.overview.stats.total, 4)
  assert.equal(report.overview.stats.successRate, 25)
  assert.equal(report.overview.stats.validationRate, 25)
  assert.equal(report.overview.averageAttemptsPerCodingLearner, 2)
  assert.equal(report.meta.excludedAdminAccounts, 1)
  assert.equal(report.meta.excludedInfrastructureRecords, 1)
  assert.equal(report.learners.some(row => row.id === ADMIN), false)
  assert.doesNotMatch(JSON.stringify(report), /Admin Person|HIDDEN-CONFIG|HIDDEN-ANSWER|validation_rules|game_config/)
})
test('configured test exclusions are optional and cannot include an admin in learner counts', () => {
  assert.equal(build(fixture(), {}, { excludedUserIds: [B] }).overview.registeredLearners, 2)
  assert.equal(build(fixture(), { includeExcluded: 'true' }, { excludedUserIds: [B] }).overview.registeredLearners, 3)
  assert.equal(build(fixture(), { includeExcluded: 'true' }, { excludedUserIds: [ADMIN] }).overview.registeredLearners, 3)
})
test('never started, inactive and completed learners are distinct; unlock timestamps are not interactions', () => {
  const report = build(), a = report.learners.find(row => row.id === A), b = report.learners.find(row => row.id === B), c = report.learners.find(row => row.id === C)
  assert.equal(a.status, 'Inactive')
  assert.equal(a.daysSince, 16)
  assert.equal(b.status, 'Curriculum completed')
  assert.equal(c.status, 'Never started')
  assert.equal(c.lastInteractionAt, null)
  assert.equal(c.daysSince, null)
  assert.ok(a.indicators.some(row => row.code === 'syntax' && row.needsSupport && row.evidence.includes('3 consecutive')))
  assert.ok(a.indicators.some(row => row.code === 'inactive'))
})
test('consecutive support indicators are evaluated chronologically within each activity', () => {
  const data = fixture()
  data.attempts = [attempt('3', A, 'runtime_error'), attempt('1', A, 'runtime_error'), attempt('2', A, 'runtime_error'), ...Array.from({ length: 5 }, (_, i) => attempt(String(i + 4), B, 'success', false))]
  let report = build(data)
  assert.ok(report.learners.find(row => row.id === A).indicators.some(row => row.code === 'runtime'))
  assert.ok(report.learners.find(row => row.id === B).indicators.some(row => row.code === 'objective'))
  data.attempts.push(attempt('9', A, 'success', true))
  report = build(data)
  assert.equal(report.learners.find(row => row.id === A).indicators.some(row => row.code === 'runtime'), false)
  assert.ok(report.learners.find(row => row.id === A).indicators.some(row => row.code === 'recovery'))
})
test('population recovery uses learner-activity pairs and never another learner validation', () => {
  const data = fixture(); data.attempts = [attempt('1', A, 'compile_error'), attempt('2', B, 'success', true)]
  assert.deepEqual(build(data).errors.recovery, { activitiesWithErrors: 1, recovered: 0, rate: 0 })
  data.attempts.push(attempt('3', A, 'success', true))
  assert.deepEqual(build(data).errors.recovery, { activitiesWithErrors: 1, recovered: 1, rate: 100 })
})
test('phase rates share the same eligible cohort and all phase activities must be complete', () => {
  const comparison = build().phaseComparison.find(row => row.id === 'L2')
  assert.equal(comparison.cohort, 2)
  assert.equal(comparison.phase1Activities, 2)
  assert.equal(comparison.phase1Completed, 1)
  assert.equal(comparison.phase2Completed, 1)
  assert.equal(comparison.phase1Rate, 50)
  assert.equal(comparison.phase2Rate, 50)
  assert.equal(comparison.subsequentRate, 100)
  assert.equal(build().phaseComparison.find(row => row.id === 'L1').gap, null)
  const data = fixture(); data.progress.find(row => row.user_id === B && row.activity_id === 'L2P2').completed_at = null
  assert.equal(build(data).phaseComparison.find(row => row.id === 'L2').subsequentRate, null)
})
test('heatmap distinguishes completed, in progress, unlocked, locked and unavailable', () => {
  const report = build()
  const states = report.learners.flatMap(row => row.heatmap.map(cell => cell.state))
  for (const state of ['completed', 'in_progress', 'unlocked', 'locked', 'unavailable']) assert.ok(states.includes(state), state)
  assert.equal(report.learners.find(row => row.id === A).heatmap.find(cell => cell.activityId === 'L2P2').state, 'locked', 'historical attempts cannot bypass current prerequisites')
})
test('date and curriculum filters change execution metrics without altering current completion', () => {
  const report = build(fixture(), { range: '7d' })
  assert.equal(report.overview.stats.total, 0)
  assert.equal(report.overview.averageCompletion, 50)
  assert.equal(report.overview.stats.successRate, null)
  assert.deepEqual(report.overview.trend, [])
  assert.equal(build(fixture(), { world: 'W3' }).overview.stats.total, 0)
  assert.equal(build(fixture(), { level: 'L1', phase: '1' }).activities.length, 1)
})
test('hotspots require multiple indicators and more than one coding learner', () => {
  const data = fixture(); data.attempts = []
  for (const user of [A, B]) for (let i = 1; i <= 4; i++) data.attempts.push(attempt(`${user}-${i}`, user, 'compile_error', false, { attempted_at: `2026-12-10T12:00:0${i}Z` }))
  assert.equal(build(data).activities.find(row => row.id === 'L2P2').hotspot, true)
  data.attempts = data.attempts.filter(row => row.user_id === A)
  assert.equal(build(data).activities.find(row => row.id === 'L2P2').hotspot, false)
})
test('directory search, ordering and participant IDs are deterministic', () => {
  const report = build()
  assert.equal(directoryRows(report, filters({ search: 'Ada' })).length, 1)
  assert.equal(directoryRows(report, filters({ sort: 'completion', direction: 'desc' }))[0].id, B)
  assert.equal(report.learners.find(row => row.id === A).participantId, build(fixture(), {}, { excludedUserIds: [B] }).learners.find(row => row.id === A).participantId)
})
test('CSV exports are pseudonymous, contain real filters/metadata and reject spreadsheet formulas', () => {
  const report = build()
  for (const name of ADMIN_EXPORTS) {
    const csv = adminCsv(report, name, filters({ learner: A }))
    assert.ok(csv.includes('generated_at'))
    assert.ok(csv.includes('2026-12-27'))
    assert.doesNotMatch(csv, new RegExp(`Ada Person|Grace Person|${A}|${B}|${ADMIN}|HIDDEN-ANSWER|HIDDEN-CONFIG`))
  }
  for (const value of ['=SUM(1,2)', ' +1', '\t@evil', '-1', '＝1']) assert.ok(csvCell(value).startsWith('"\''))
  assert.equal(csvCell('a,"b"\nc'), '"a,""b""\nc"')
  assert.equal(csvCell(12), '"12"')
})
test('empty cohorts retain N/A rates and produce header-only data exports without fake learners', () => {
  const data = fixture(); data.profiles = [profile(ADMIN, 'Admin', 'admin')]
  const report = build(data)
  assert.equal(report.overview.registeredLearners, 0)
  assert.equal(report.overview.averageCompletion, null)
  assert.equal(report.overview.stats.successRate, null)
  assert.equal(report.learners.length, 0)
  assert.ok(adminCsv(report, 'learner_summary', filters()).includes('participant_id'))
})
test('admin filters reject identity/role overrides, invalid IDs, repeated params and oversized pages', () => {
  for (const query of ['?role=admin', '?userId=x', '?pageSize=101', '?page=0', '?range=all&range=7d', '?includeExcluded=maybe', '?phase=3', '?learner=bad']) assert.throws(() => adminFilters('/api/admin/learners' + query), /invalid-admin-filter/)
})
test('protected role lookup uses the verified user, ignores arbitrary metadata, and checks every call', async () => {
  let role = 'admin', calls = 0
  const options = { roleDb: async query => { calls++; assert.ok(query.includes(`user_id=eq.${ADMIN}`)); return [{ user_id: ADMIN, role }] } }
  await requireAdmin(ADMIN, 'Bearer token', {}, options)
  role = 'learner'
  await assert.rejects(requireAdmin(ADMIN, 'Bearer token', {}, options), error => error.httpStatus === 403)
  assert.equal(calls, 2)
  await assert.rejects(requireAdmin(A, 'Bearer forged-admin-metadata', {}, { roleDb: async () => [{ user_id: A, role: 'learner' }] }), /admin-required/)
})
test('privileged reader is GET-only, keeps credentials in headers and sanitises provider failures', async () => {
  const calls = [], secret = 'sb_secret_synthetic_server_only'
  const db = adminDatabaseClient({ supabaseUrl: 'https://fixture.supabase.co', supabaseAdminKey: secret }, async (url, init) => { calls.push({ url, init }); return new Response('[]', { status: 200 }) })
  await db('profiles?select=user_id')
  assert.equal(calls[0].init.method, 'GET')
  assert.equal(calls[0].init.headers.apikey, secret)
  assert.equal(calls[0].init.headers.Authorization, undefined)
  assert.ok(!calls[0].url.includes(secret))
  await assert.rejects(db('rpc/anything'), /admin-read-not-allowed/)
  assert.throws(() => adminDatabaseClient({ supabaseUrl: 'https://fixture.supabase.co', supabaseAdminKey: 'sb_publishable_wrong' }), /admin-reports-not-configured/)
  const unavailable = adminDatabaseClient({ supabaseUrl: 'https://fixture.supabase.co', supabaseAdminKey: secret }, async () => new Response('secret-provider-message', { status: 401 }))
  await assert.rejects(unavailable('profiles?select=user_id'), error => error.message === 'admin-reports-unavailable')
})
test('shared reader paginates and refuses silent truncation', async () => {
  const calls = []
  const rows = await pagedAnalyticsRead(async query => { calls.push(query); return query.includes('offset=0') ? Array(500).fill({}) : [{ id: 'last' }] }, 'executionattempts?select=attempt_id')
  assert.equal(rows.length, 501)
  assert.ok(calls[1].includes('offset=500'))
  await assert.rejects(pagedAnalyticsRead(async () => Array(500).fill({}), 'executionattempts?select=attempt_id', 500), /analytics-history-too-large/)
})
test('admin service caches source rows across tabs, paginates directories and excludes admin individual reports', async () => {
  const data = fixture(), calls = []
  const service = createAdminAnalytics({}, { now: () => now, db: async query => { calls.push(query); return data[query.split('?')[0] === 'learnerprogress' ? 'progress' : query.split('?')[0] === 'executionattempts' ? 'attempts' : query.split('?')[0]] } })
  const directory = await service.read('learners', filters({ pageSize: '1' }))
  assert.equal(directory.total, 3)
  assert.equal(directory.learners.length, 1)
  await service.read('errors', filters()); assert.equal(calls.length, 6)
  const individual = await service.read('individual', filters(), A)
  assert.equal(individual.report.overview.displayName, 'Ada Person')
  await assert.rejects(service.read('individual', filters(), ADMIN), /learner-report-not-found/)
  service.invalidate(); await service.read('overview', filters()); assert.equal(calls.length, 12)
})
test('HTTP admin APIs and every export require fresh role checks before population access', async () => {
  let role = 'learner', privilegedReads = 0, checks = 0
  const config = executionConfig({})
  const app = createApp(config, { authenticate: async req => { if (req.headers.authorization !== 'Bearer valid') throw new ExecutionError('sign-in-required', 401); return ADMIN }, requireAdmin: async (id, auth) => requireAdmin(id, auth, config, { roleDb: async () => { checks++; return [{ user_id: ADMIN, role }] } }), adminAnalytics: { invalidate() {}, read: async kind => { privilegedReads++; return kind === 'export' ? '"safe","csv"\r\n' : { registeredLearners: 0 } } } })
  app.listen(0, '127.0.0.1'); await once(app, 'listening')
  const base = `http://127.0.0.1:${app.address().port}`, headers = { Authorization: 'Bearer valid' }
  const routes = ['/api/admin/learning-analytics', '/api/admin/learners', `/api/admin/learners/${A}/analytics`, '/api/admin/activities/analytics', '/api/admin/errors/analytics', ...ADMIN_EXPORTS.map(name => `/api/admin/exports/${name}.csv`)]
  try {
    for (const path of routes) {
      assert.equal((await fetch(base + path)).status, 401)
      assert.equal((await fetch(base + path, { headers })).status, 403)
    }
    assert.equal(privilegedReads, 0)
    role = 'admin'
    for (const path of routes) assert.equal((await fetch(base + path, { headers })).status, 200)
    const csv = await fetch(base + '/api/admin/exports/overall_summary.csv', { headers })
    assert.match(csv.headers.get('content-type'), /text\/csv/)
    assert.equal(csv.headers.get('cache-control'), 'no-store')
    assert.match(csv.headers.get('content-disposition'), /overall_summary\.csv/)
    role = 'learner'
    assert.equal((await fetch(base + '/api/admin/learning-analytics', { headers })).status, 403)
    role = 'admin'
    assert.equal((await fetch(base + '/api/admin/learners', { method: 'POST', headers })).status, 405)
    assert.equal((await fetch(base + '/api/admin/learning-analytics?role=admin', { headers })).status, 400)
    assert.equal((await fetch(base + '/api/admin/learning-analytics', { headers: { ...headers, Origin: 'https://foreign.test' } })).status, 403)
    assert.ok(checks >= routes.length * 2)
  } finally { app.closeAllConnections(); await new Promise(resolve => app.close(resolve)) }
})
