import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { describeAttempts, buildAnalytics, performanceIndex, eligibleAttempts, executionSummary, recoverySummary } from '../src/analytics/calculations.js'
import { analyticsFilters, createLearningAnalytics } from '../src/analytics/learningAnalytics.js'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { ExecutionError } from '../src/services/executionService.js'

const now = Date.parse('2026-12-27T12:00:00Z')
const activity = (id, level, phase, extra = {}) => ({ activity_id: id, level_id: level, phase, activity_type: 'code', is_active: true, title: id, sequence_no: phase, ...extra })
const completed = (id, user = 'a', extra = {}) => ({ activity_id: id, user_id: user, status: 'completed', completed_at: '2026-12-26T12:00:00Z', ...extra })
const attempt = (id, status = 'success', passed = true, extra = {}) => ({ attempt_id: id, user_id: 'a', activity_id: 'L2P2', execution_status: status, passed_validation: passed, error_type: status === 'compile_error' ? 'compilation' : status === 'runtime_error' ? 'runtime' : null, attempted_at: `2026-12-26T12:00:0${id}Z`, ...extra })
function fixture() { return {
  profiles: [{ user_id: 'a', display_name: 'Ada' }, { user_id: 'b', display_name: 'Other person' }],
  worlds: [{ world_id: 'W1', title: 'The Basics', sequence_no: 1, is_active: true }, { world_id: 'W3', title: 'OOP', sequence_no: 3, is_active: false }],
  levels: [{ level_id: 'L1', title: 'First Output', world_id: 'W1', sequence_no: 1, is_active: true }, { level_id: 'L2', title: 'Variables', world_id: 'W1', sequence_no: 2, is_active: true }, { level_id: 'L9', title: 'Objects', world_id: 'W3', sequence_no: 9, is_active: false }],
  activities: [activity('L1P1', 'L1', 1), activity('L1P2', 'L1', 2, { is_active: false }), activity('L2P1', 'L2', 1, { prerequisite_activity_id: 'L1P1' }), activity('L2P2', 'L2', 2, { prerequisite_activity_id: 'L2P1' }), activity('L9P1', 'L9', 1, { is_active: false })],
  progress: [], attempts: [],
} }
const build = (snapshot, filters) => buildAnalytics(snapshot, 'a', { now, filters })

test('new learners have real zero states, N/A rates, no performance score and locked rewards', () => {
  const result = build(fixture())
  assert.equal(result.overview.displayName, 'Ada')
  assert.equal(result.overview.total, 3)
  assert.equal(result.overview.completed, 0)
  assert.equal(result.overview.xp, 0)
  assert.equal(result.overview.rank, 1)
  assert.equal(result.stats.successRate, null)
  assert.equal(result.overview.performanceIndex.value, null)
  assert.equal(result.achievements.filter(row => row.earned).length, 0)
  assert.equal(result.concepts.find(row => row.id === 'L1').phases[1].total, 0)
  assert.equal(result.overview.resumeId, 'L1P1')
})
test('outcomes are exclusive, duplicates and known service failures are excluded, foreign users never count', () => {
  const rows = [attempt('1'), attempt('2', 'success', false), attempt('3', 'compile_error', false), attempt('4', 'runtime_error', false), attempt('5', 'runtime_error', false, { error_type: 'provider_unavailable' }), attempt('1'), attempt('6', 'success', true, { user_id: 'b' })]
  const eligible = eligibleAttempts(rows, 'a')
  const result = executionSummary(eligible.attempts)
  assert.equal(result.total, 4)
  assert.equal(result.successful, 2)
  assert.equal(result.validationPasses, 1)
  assert.equal(result.programmingErrors, 2)
  assert.equal(result.successRate, 50)
  assert.equal(result.validationRate, 25)
  assert.equal(result.distribution.reduce((sum, row) => sum + row.count, 0), 4)
  assert.equal(eligible.excluded, 1)
  assert.equal(eligible.duplicates, 1)
})
test('recovery counts activities once and requires chronological validation after an error', () => {
  const rows = [attempt('1'), attempt('2', 'compile_error', false), attempt('3', 'runtime_error', false), attempt('4'), attempt('5'), attempt('6', 'runtime_error', false, { activity_id: 'L1P1' })]
  const result = recoverySummary(rows)
  assert.equal(result.activitiesWithErrors, 2)
  assert.equal(result.recovered.length, 1)
  assert.equal(result.rate, 50)
  assert.equal(recoverySummary([attempt('1'), attempt('2', 'compile_error', false)]).recovered.length, 0)
  assert.equal(recoverySummary([attempt('1', 'compile_error', false), attempt('2', 'success', true, { attempted_at: '2026-12-26T12:00:01Z' })]).recovered.length, 0)
})
test('completion XP is derived once, includes single-phase, level and Dunia bonuses, and ignores inactive phases', () => {
  const data = fixture(); data.progress = ['L1P1', 'L2P1', 'L2P2', 'L1P2'].map(id => completed(id)); data.attempts = [attempt('1'), attempt('2')]
  const first = build(data), second = build({ ...data, attempts: [...data.attempts, attempt('3')] })
  assert.equal(first.overview.xp, 50 + 50 + 100 + 25 + 25 + 200)
  assert.equal(second.overview.xp, first.overview.xp)
  assert.equal(first.overview.rank, 1)
  assert.equal(first.overview.allCompleted, true)
  assert.equal(first.achievements.find(row => row.id === 'variables').earned, true)
  assert.equal(first.achievements.find(row => row.id === 'adventurer').earned, true)
  assert.equal(first.concepts.find(row => row.id === 'L9').status, 'Coming soon')
})
test('multi-activity phases require each active activity and objective counts are not invented', () => {
  const data = fixture(); data.activities.push(activity('L2P102', 'L2', 1)); data.progress = [completed('L2P1')]
  const result = build(data).concepts.find(row => row.id === 'L2')
  assert.deepEqual(result.phases[0], { phase: 1, completed: 1, total: 2 })
  assert.equal(result.objectives, null)
  assert.notEqual(result.status, 'Completed')
})
test('supported multi-objective evidence is counted using the existing backend snapshot', () => {
  const data = fixture(); data.activities.push(activity('L3P2', 'L2', 2, { validation_rules: { required_missions: [{ id: 'a' }, { id: 'b' }] } })); data.progress.push(completed('L3P2', 'a', { status: 'unlocked', learning_evidence: { verified: false, version: 1, events: [{ kind: 'java_mission', missionId: 'a' }] } }))
  assert.deepEqual(build(data).activities.find(row => row.id === 'L3P2').objectives, { completed: 1, total: 2 })
})
test('performance index uses configured weights and removes recovery weight when no errors occurred', () => {
  assert.equal(performanceIndex(50, { total: 3, successRate: 100 }, { activitiesWithErrors: 0, rate: null }).value, 62.5)
  assert.equal(performanceIndex(50, { total: 3, successRate: 100 }, { activitiesWithErrors: 2, rate: 50 }).value, 60)
  assert.equal(performanceIndex(50, { total: 2, successRate: 100 }, { activitiesWithErrors: 0 }).value, null)
})
test('date/Dunia/concept filters use UTC timestamps, preserve all-time rewards and never add empty days', () => {
  const data = fixture(); data.attempts = [attempt('1', 'success', true, { attempted_at: '2026-12-01T12:00:00Z' }), attempt('2', 'success', true, { attempted_at: '2026-12-26T23:00:00-03:00' })]
  data.progress = [completed('L1P1')]
  const result = build(data, { range: '7d', world: 'W1', concept: 'L2' })
  assert.equal(result.stats.total, 1)
  assert.equal(result.trend.length, 1)
  assert.equal(result.trend[0].date, '2026-12-27')
  assert.equal(result.overview.xp, 75)
  assert.equal(build(data, { range: 'all', world: 'W3' }).stats.total, 0)
})
test('rule-based recommendations and achievements need actual evidence, not requests to an AI', () => {
  const data = fixture(); data.progress = ['L1P1', 'L2P1'].map(id => completed(id)); data.attempts = [attempt('1', 'compile_error', false, { error_type: 'incompatible_types' }), attempt('2', 'compile_error', false, { error_type: 'incompatible_types' }), attempt('3', 'runtime_error', false), attempt('4')]
  const result = build(data)
  assert.ok(result.recommendations.some(row => row.reason === 'types'))
  assert.equal(result.achievements.find(row => row.id === 'debugging').earned, true)
  assert.equal(result.achievements.find(row => row.id === 'persistence').earned, true)
  assert.equal(result.achievements.find(row => row.id === 'persistence').earnedAt, data.attempts[3].attempted_at)
  data.progress[0].completed_at = null
  assert.equal(build(data).achievements.find(row => row.id === 'hello').earnedAt, null)
})
test('response contains no raw evidence, answer keys, learner source code or other profile', () => {
  const data = fixture(); data.activities[0].validation_rules = { secret: 'HIDDEN-ANSWER' }; data.progress.push(completed('L1P1', 'b')); data.attempts.push(attempt('1', 'success', true, { user_id: 'b', submitted_code: 'PRIVATE-SOURCE' }))
  const text = JSON.stringify(build(data))
  assert.doesNotMatch(text, /HIDDEN-ANSWER|PRIVATE-SOURCE|Other person|learning_evidence|validation_rules|game_config/)
  assert.equal(build(data).overview.completed, 0)
})
test('filters reject user identity overrides, invalid values and duplicate parameters', () => {
  for (const query of ['?userId=b', '?range=year', '?world=W1&world=W2', '?concept=%22or%22']) assert.throws(() => analyticsFilters('/api/learning-analytics' + query), /invalid-analytics-filter/)
})
test('service forwards owner filters, paginates, caches per learner and invalidates after changes', async () => {
  const calls = [], data = fixture()
  const db = async query => { calls.push(query); return query.startsWith('profiles?') ? data.profiles : query.startsWith('executionattempts?') ? [] : query.startsWith('learnerprogress?') ? [] : query.startsWith('activities?') ? data.activities : query.startsWith('levels?') ? data.levels : data.worlds }
  const service = createLearningAnalytics({}, { db, now: () => now })
  await service.get('a', 'Bearer a'); await service.get('a', 'Bearer a', { range: '7d' }); assert.equal(calls.length, 6)
  assert.ok(calls.filter(query => /profiles|executionattempts|learnerprogress/.test(query)).every(query => query.includes('user_id=eq.a')))
  service.invalidate('a'); await service.get('a', 'Bearer a'); assert.equal(calls.length, 12)
  await service.get('b', 'Bearer b'); assert.equal(calls.length, 18)
})
test('HTTP analytics derives identity from verified auth and rejects guests, wrong origins and client user IDs', async () => {
  const seen = []
  const app = createApp(executionConfig({}), { authenticate: async req => { if (req.headers.authorization !== 'Bearer good') throw new ExecutionError('sign-in-required', 401); return 'verified-a' }, analytics: { get: async (...args) => { seen.push(args); return { overview: { completed: 0 } } }, invalidate() {} } })
  app.listen(0, '127.0.0.1'); await once(app, 'listening')
  const url = `http://127.0.0.1:${app.address().port}/api/learning-analytics`
  try {
    assert.equal((await fetch(url)).status, 401)
    assert.equal((await fetch(url, { headers: { Authorization: 'Bearer good', Origin: 'https://foreign.test' } })).status, 403)
    assert.equal((await fetch(url + '?userId=b', { headers: { Authorization: 'Bearer good' } })).status, 400)
    assert.equal((await fetch(url, { headers: { Authorization: 'Bearer good' } })).status, 200)
    assert.equal(seen[0][0], 'verified-a')
    assert.equal(seen[0][1], 'Bearer good')
    assert.equal((await fetch(url, { method: 'POST' })).status, 405)
  } finally { app.closeAllConnections(); await new Promise(resolve => app.close(resolve)) }
})

test('curriculum order follows Dunia then level then activity even when sequence numbers restart', () => {
  const data = fixture()
  data.worlds.push({ world_id: 'W2', title: 'Logic', sequence_no: 2, is_active: true })
  data.levels.push({ level_id: 'L5', title: 'Booleans', world_id: 'W2', sequence_no: 1, is_active: true })
  data.activities.push(activity('L5P1', 'L5', 1, { prerequisite_activity_id: 'L2P2' }))
  data.progress = data.activities.map(row => completed(row.activity_id))
  const result = build(data)
  assert.deepEqual(result.concepts.map(row => row.id), ['L1', 'L2', 'L5', 'L9'])
  assert.equal(result.activities.find(row => row.id === 'L1P1').nextActivityId, 'L2P1')
  assert.equal(result.activities.find(row => row.id === 'L2P2').nextActivityId, 'L5P1')
})

test('saved diagnostics refine generic error labels without overwriting specific ones', () => {
  const rows = describeAttempts([
    attempt('1', 'compile_error', false, { error_code: 'MISSING_SEMICOLON' }), attempt('2', 'runtime_error', false, { error_code: 'ARRAY_INDEX' }),
    attempt('3', 'compile_error', false, { error_code: 'COMPILATION_UNKNOWN' }), attempt('4', 'compile_error', false, { error_code: null }),
    attempt('5', 'compile_error', false, { error_type: 'incompatible_types', error_code: 'MISSING_BRACE' }), attempt('6'),
  ], [])
  assert.deepEqual(rows.map(row => row.error_type), ['missing_semicolon', 'array_index', 'compilation', 'compilation', 'incompatible_types', null])
  assert.ok(rows.every(row => !Object.hasOwn(row, 'error_code')))
  assert.equal(eligibleAttempts(rows, 'a').attempts.length, 6)
})
test('game-verified completion credits only the latest successful run before completion', () => {
  const run = (id, extra) => attempt(id, 'success', false, { activity_id: 'L6P2', ...extra })
  const rows = [run('1'), run('2'), attempt('3', 'compile_error', false, { activity_id: 'L6P2' }), run('5'), run('4', { user_id: 'b' })]
  const progress = extra => [completed('L6P2', 'a', { completed_at: '2026-12-26T12:00:04Z', learning_evidence: { verified: true }, ...extra })]
  const passed = (...args) => describeAttempts(...args).filter(row => row.passed_validation).map(row => row.attempt_id)
  assert.deepEqual(passed(rows, progress()), ['2'])
  assert.deepEqual(passed(rows, progress({ status: 'unlocked', completed_at: null })), [])
  assert.deepEqual(passed(rows, progress({ learning_evidence: { verified: false } })), [])
  assert.deepEqual(passed(rows, progress({ activity_id: 'L5P2' })), [])
  assert.equal(rows.some(row => row.passed_validation), false)
})
