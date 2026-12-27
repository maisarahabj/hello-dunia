import { GAME_VERIFIED, buildAnalytics, eligibleAttempts, executionSummary, filterAttempts, rate, recoverySummary } from './calculations.js'

export const ADMIN_DEFAULTS = Object.freeze({ inactiveDays: 7, compilationStreak: 3, runtimeStreak: 3, unvalidatedStreak: 5, excludedUserIds: [] })
const list = value => Array.isArray(value) ? value : []
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null
const mean = values => values.length && values.every(value => value != null) ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10 : null
const meaningfulProgress = row => row.status === 'completed' || row.attempts_count > 0 || row.learning_evidence?.version > 0 || list(row.learning_evidence?.events).length > 0
const endDate = rows => rows.length && rows.every(row => timestamp(row?.completed_at) !== null) ? Math.max(...rows.map(row => timestamp(row.completed_at))) : null
const trailing = (rows, predicate) => { let count = 0; for (let i = rows.length - 1; i >= 0 && predicate(rows[i]); i--) count++; return count }

export function buildAdminAnalytics(snapshot, filters = {}, { now = Date.now(), settings = {} } = {}) {
  const config = { ...ADMIN_DEFAULTS, ...settings }, excludedIds = new Set(config.excludedUserIds)
  const registered = list(snapshot.profiles).filter(row => row.role === 'learner').toSorted((a, b) => a.user_id.localeCompare(b.user_id))
  const participantIds = new Map(registered.map((row, i) => [row.user_id, `P${String(i + 1).padStart(3, '0')}`]))
  const profiles = registered.filter(row => filters.includeExcluded || !excludedIds.has(row.user_id))
  const owners = new Set(profiles.map(row => row.user_id))
  const progress = list(snapshot.progress).filter(row => owners.has(row.user_id))
  const rawAttempts = list(snapshot.attempts).filter(row => owners.has(row.user_id))
  const progressByUser = Map.groupBy(progress, row => row.user_id), attemptsByUser = Map.groupBy(rawAttempts, row => row.user_id)
  const curriculum = buildAnalytics({ ...snapshot, profiles: [], progress: [], attempts: [] }, '__curriculum__', { now })
  const active = curriculum.activities.filter(row => row.active)
  const activeById = new Map(active.map(row => [row.id, row]))
  const allEligible = [], learnerReports = new Map(), entries = []
  const runtimeFilters = { range: filters.range || 'all', world: filters.world || '', concept: filters.level || '' }
  function selectAttempts(attempts) {
    return filterAttempts(attempts, snapshot.activities, snapshot.levels, runtimeFilters, now).filter(row => {
      const activity = activeById.get(row.activity_id) ?? curriculum.activities.find(item => item.id === row.activity_id)
      return (!filters.phase || activity?.phase === Number(filters.phase)) && (!filters.activity || row.activity_id === filters.activity)
    })
  }
  for (const profile of profiles) {
    const ownProgress = progressByUser.get(profile.user_id) ?? [], eligible = eligibleAttempts(attemptsByUser.get(profile.user_id) ?? [], profile.user_id)
    allEligible.push(...eligible.attempts)
    const own = { ...snapshot, profiles: [profile], progress: ownProgress, attempts: eligible.attempts }
    const individual = buildAnalytics(own, profile.user_id, { now, filters: runtimeFilters })
    learnerReports.set(profile.user_id, individual)
    const allRuns = eligible.attempts, selected = selectAttempts(allRuns), stats = executionSummary(selected)
    const startedIds = new Set([...ownProgress.filter(meaningfulProgress).map(row => row.activity_id), ...allRuns.map(row => row.activity_id)])
    const interactions = [...ownProgress.filter(meaningfulProgress).filter(row => timestamp(row.last_accessed_at) !== null).map(row => ({ activityId: row.activity_id, at: row.last_accessed_at })), ...allRuns.map(row => ({ activityId: row.activity_id, at: row.attempted_at }))].sort((a, b) => timestamp(b.at) - timestamp(a.at))
    const latest = interactions[0] ?? null, daysSince = latest ? Math.max(0, Math.floor((now - timestamp(latest.at)) / 86400000)) : null
    const started = startedIds.size > 0, completed = individual.overview.allCompleted
    const status = completed ? 'Curriculum completed' : !started ? 'Never started' : daysSince !== null && daysSince >= config.inactiveDays ? 'Inactive' : 'Learning'
    const indicators = []
    for (const [id, rows] of Map.groupBy(allRuns, row => row.activity_id)) {
      for (const [code, predicate, threshold, title, topic] of [
        ['syntax', row => row.execution_status === 'compile_error', config.compilationStreak, 'Repeated syntax difficulty', 'Review the Java syntax in Learn and the recorded compiler feedback.'],
        ['runtime', row => row.execution_status === 'runtime_error', config.runtimeStreak, 'Repeated execution difficulty', 'Revisit how values and game actions behave while Java runs.'],
        ['objective', row => row.execution_status === 'success' && !row.passed_validation, config.unvalidatedStreak, 'Objective not yet met', 'Compare the game result with Your Task; a successful run can still leave objectives to explore.'],
      ]) {
        if (code === 'objective' && GAME_VERIFIED.has(id) && ownProgress.some(row => row.activity_id === id && row.status === 'completed')) continue
        const count = trailing(rows, predicate)
        if (count >= threshold) indicators.push({ code, activityId: id, title, evidence: `${count} consecutive matching runs in this activity, ending ${rows.at(-1).attempted_at}.`, recommendation: topic, needsSupport: true })
      }
    }
    const recovery = recoverySummary(allRuns)
    if (status === 'Inactive') indicators.push({ code: 'inactive', activityId: latest?.activityId ?? null, title: 'No recent recorded interaction', evidence: `${daysSince} days since the latest recorded learning interaction; required curriculum is unfinished.`, recommendation: 'Offer a gentle invitation to continue at the last activity. Recorded errors do not establish why a learner paused.', needsSupport: true })
    if (recovery.recovered.length) indicators.push({ code: 'recovery', activityId: recovery.recovered[0].activityId, title: 'Demonstrated recovery', evidence: `${recovery.recovered.length} learner–activity pair(s) had a validation pass after an earlier programming error.`, recommendation: 'Recognise the recorded debugging progress without assuming independent correction of the same error.', needsSupport: false })
    if (completed) indicators.push({ code: 'completed', activityId: null, title: 'Curriculum completed', evidence: `${individual.overview.completed}/${individual.overview.total} currently required activities completed.`, recommendation: 'Encourage revision and free exploration.', needsSupport: false })
    const heatmap = curriculum.activities.map(activity => {
      const record = ownProgress.find(row => row.activity_id === activity.id), presentation = individual.activities.find(row => row.id === activity.id)
      const state = !activity.active ? 'unavailable' : record?.status === 'completed' ? 'completed' : !presentation?.available ? 'locked' : startedIds.has(activity.id) ? 'in_progress' : 'unlocked'
      return { activityId: activity.id, state, historicalCompleted: !activity.active && record?.status === 'completed' }
    })
    entries.push({ id: profile.user_id, participantId: participantIds.get(profile.user_id), name: profile.display_name || 'Learner', completion: individual.overview.percentage, completed: individual.overview.completed, required: individual.overview.total, started, status, stats, lastActivityId: latest?.activityId ?? null, lastActivityTitle: curriculum.activities.find(row => row.id === latest?.activityId)?.title ?? null, lastInteractionAt: latest?.at ?? null, daysSince, latestOutcome: allRuns.at(-1)?.execution_status ?? null, indicators, heatmap, excludedRecords: eligible.excluded, duplicateRecords: eligible.duplicates, startedIds })
  }
  const selectedAttempts = selectAttempts(allEligible).toSorted((a, b) => timestamp(a.attempted_at) - timestamp(b.attempted_at) || a.attempt_id.localeCompare(b.attempt_id))
  const stats = executionSummary(selectedAttempts)
  const selectedActivities = active.filter(row => (!filters.world || row.worldId === filters.world) && (!filters.level || row.levelId === filters.level) && (!filters.phase || row.phase === Number(filters.phase)) && (!filters.activity || row.id === filters.activity))
  const activityAnalysis = selectedActivities.map(activity => {
    const starters = entries.filter(row => row.startedIds.has(activity.id))
    const completions = entries.filter(row => row.heatmap.some(cell => cell.activityId === activity.id && cell.state === 'completed'))
    const attempts = selectedAttempts.filter(row => row.activity_id === activity.id), stats = executionSummary(attempts), codingLearners = new Set(attempts.map(row => row.user_id)).size
    const averageAttempts = codingLearners ? Math.round(attempts.length / codingLearners * 10) / 10 : null
    const errorRate = rate(stats.programmingErrors, stats.total), reasons = []
    if (codingLearners >= 2 && averageAttempts >= 3) reasons.push('At least three runs per coding learner')
    if (codingLearners >= 2 && errorRate >= 40) reasons.push('Programming errors in at least 40% of eligible runs')
    if (codingLearners >= 2 && stats.total >= 5 && stats.validationRate <= 40) reasons.push('Validation passes in at most 40% of eligible runs')
    const commonErrors = [...Map.groupBy(attempts.filter(row => row.execution_status !== 'success'), row => row.error_type || (row.execution_status === 'compile_error' ? 'compilation' : 'runtime'))].map(([category, rows]) => ({ category, count: rows.length })).sort((a, b) => b.count - a.count)
    return { id: activity.id, title: activity.title, worldId: activity.worldId, levelId: activity.levelId, levelTitle: activity.levelTitle, phase: activity.phase, started: starters.length, completed: completions.length, completionRate: rate(completions.length, starters.length), codingLearners, averageAttempts, stats, compilationErrorRate: rate(stats.compilationErrors, stats.total), runtimeErrorRate: rate(stats.runtimeErrors, stats.total), errorRate, commonErrors, inactiveLastAccess: entries.filter(row => row.status === 'Inactive' && row.lastActivityId === activity.id).length, hotspot: reasons.length >= 2, hotspotEvidence: reasons.length >= 2 ? reasons : [] }
  })
  const concepts = curriculum.concepts.filter(row => (!filters.world || row.worldId === filters.world) && (!filters.level || row.id === filters.level) && (!filters.activity || activeById.get(filters.activity)?.levelId === row.id)).map(level => {
    const activities = active.filter(row => row.levelId === level.id), phase1 = activities.filter(row => row.phase === 1), phase2 = activities.filter(row => row.phase === 2)
    const cohort = entries.filter(row => learnerReports.get(row.id).activities.some(activity => phase1.some(required => required.id === activity.id) && (activity.available || activity.completed)) || activities.some(activity => row.startedIds.has(activity.id)))
    const phaseDone = (learner, phase) => phase.length > 0 && phase.every(activity => learner.heatmap.some(cell => cell.activityId === activity.id && cell.state === 'completed'))
    const p1 = cohort.filter(row => phaseDone(row, phase1)), p2 = cohort.filter(row => phaseDone(row, phase2))
    const both = p1.filter(row => phaseDone(row, phase2))
    let subsequent = 0, unknownChronology = 0
    for (const learner of both) {
      const owned = progressByUser.get(learner.id) ?? []
      const first = endDate(phase1.map(activity => owned.find(row => row.activity_id === activity.id))), second = endDate(phase2.map(activity => owned.find(row => row.activity_id === activity.id)))
      if (first === null || second === null) unknownChronology++
      else if (second > first) subsequent++
    }
    const firstRate = phase1.length ? rate(p1.length, cohort.length) : null, secondRate = phase2.length ? rate(p2.length, cohort.length) : null
    return { id: level.id, title: level.title, worldId: level.worldId, cohort: cohort.length, phase1Activities: phase1.length, phase2Activities: phase2.length, phase1Completed: p1.length, phase2Completed: p2.length, phase1Rate: firstRate, phase2Rate: secondRate, gap: firstRate !== null && secondRate !== null ? Math.round((firstRate - secondRate) * 10) / 10 : null, phase1Completers: p1.length, bothCompleted: both.length, subsequentCompleted: subsequent, unknownChronology, subsequentRate: phase1.length && phase2.length && !unknownChronology ? rate(subsequent, p1.length) : null }
  })
  const recoveries = entries.map(row => recoverySummary(selectAttempts(eligibleAttempts(attemptsByUser.get(row.id) ?? [], row.id).attempts)))
  const recovery = { activitiesWithErrors: recoveries.reduce((sum, row) => sum + row.activitiesWithErrors, 0), recovered: recoveries.reduce((sum, row) => sum + row.recovered.length, 0) }
  recovery.rate = rate(recovery.recovered, recovery.activitiesWithErrors)
  const errorRows = [...Map.groupBy(selectedAttempts.filter(row => row.execution_status !== 'success'), row => JSON.stringify([row.activity_id, row.error_type || (row.execution_status === 'compile_error' ? 'compilation' : 'runtime')]))].map(([key, rows]) => {
    const [activityId, category] = JSON.parse(key), activity = curriculum.activities.find(row => row.id === activityId)
    return { activityId, title: activity?.title ?? activityId, levelId: activity?.levelId ?? null, levelTitle: activity?.levelTitle ?? null, worldId: activity?.worldId ?? null, kind: rows[0].execution_status === 'compile_error' ? 'compilation' : 'runtime', category, count: rows.length, learners: new Set(rows.map(row => row.user_id)).size }
  }).sort((a, b) => b.count - a.count)
  const trend = [...Map.groupBy(selectedAttempts, row => new Date(row.attempted_at).toISOString().slice(0, 10))].map(([date, rows]) => ({ date, learners: new Set(rows.map(row => row.user_id)).size, ...executionSummary(rows) }))
  const started = entries.filter(row => row.started), codingLearners = new Set(selectedAttempts.map(row => row.user_id)).size
  const funnel = curriculum.worlds.filter(row => row.active).map(world => {
    const requirements = active.filter(row => row.worldId === world.id)
    return { worldId: world.id, title: world.title, required: requirements.length, started: entries.filter(row => requirements.some(activity => row.startedIds.has(activity.id))).length, completed: requirements.length ? entries.filter(row => requirements.every(activity => row.heatmap.some(cell => cell.activityId === activity.id && cell.state === 'completed'))).length : 0 }
  })
  const publicEntries = entries.map(({ startedIds, ...row }) => row)
  return { generatedAt: new Date(now).toISOString(), filters, overview: { registeredLearners: profiles.length, startedLearners: started.length, completedLearners: entries.filter(row => row.status === 'Curriculum completed').length, averageCompletion: mean(entries.map(row => row.completion)), averageStartedCompletion: mean(started.map(row => row.completion)), codingLearners, averageAttemptsPerCodingLearner: codingLearners ? Math.round(stats.total / codingLearners * 10) / 10 : null, needsSupport: entries.filter(row => row.indicators.some(item => item.needsSupport)).length, stats, funnel, trend }, learners: publicEntries, activities: activityAnalysis, phaseComparison: concepts, errors: { stats, categories: errorRows, unvalidatedSuccesses: stats.successful - stats.validationPasses, recovery, recurringActivities: activityAnalysis.filter(row => row.hotspot) }, curriculum: { worlds: curriculum.worlds, levels: curriculum.concepts.map(row => ({ id: row.id, title: row.title, worldId: row.worldId, active: row.active })), activities: curriculum.activities.map(row => ({ id: row.id, title: row.title, worldId: row.worldId, levelId: row.levelId, phase: row.phase, active: row.active })) }, meta: { excludedTestLearners: registered.length - profiles.length, excludedAdminAccounts: list(snapshot.profiles).filter(row => row.role === 'admin').length, excludedInfrastructureRecords: entries.reduce((sum, row) => sum + row.excludedRecords, 0), duplicateRecords: entries.reduce((sum, row) => sum + row.duplicateRecords, 0), timezone: 'UTC', inactiveDays: config.inactiveDays, notes: [ 'Completion, participation and support indicators use the current curriculum and all-time recorded history; execution metrics follow date and curriculum filters.', 'Started means a completion, saved interaction evidence or eligible code run. Automatically unlocked rows alone do not prove participation.', 'Latest interaction ignores automatic unlock timestamps and uses saved participation timestamps or eligible code runs.', 'Population recovery counts learner–activity pairs. Validation after an error does not prove independent correction of that exact error.', 'Phase rates use the same prerequisite-eligible cohort and every required activity in each phase. Chronological conversion is unavailable if completion timestamps are missing.', 'In Level 6 and Level 7 Phase 2 the task is passed by playing the game, so one validation pass is credited to the latest successful run before completion.', 'Reported difficulties are support signals, not proof that errors caused inactivity. No AI requests are made.', 'Archived executions remain historical data; active activity reports and completion requirements exclude inactive activities.' ] }, individual: id => learnerReports.get(id) }
}
