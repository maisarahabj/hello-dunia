import { completionProgress } from '../../../shared/completionProgress.mjs'
import { ensureActivityOpen, progressSnapshot } from '../services/learningProgress.js'

export const ANALYTICS_DEFAULTS = Object.freeze({ phase1Xp: 50, phase2Xp: 100, levelXp: 25, worldXp: 200, rankStep: 500, minimumAttempts: 3, weights: { completion: .6, execution: .2, recovery: .2 } })
export const rate = (count, total) => total ? Math.round(count / total * 1000) / 10 : null
const list = value => Array.isArray(value) ? value : []
const time = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null
const latestDate = rows => rows.length && rows.every(row => time(row?.completed_at) !== null) ? new Date(Math.max(...rows.map(row => time(row.completed_at)))).toISOString() : null
const order = (a, b) => (a.sequence_no ?? 999) - (b.sequence_no ?? 999) || String(a.activity_id ?? a.level_id ?? a.world_id).localeCompare(String(b.activity_id ?? b.level_id ?? b.world_id), undefined, { numeric: true })

// These activities are passed by playing the game after Java has run, so the run
// itself is saved without a validation pass.
export const GAME_VERIFIED = new Set(['L6P2', 'L6P202', 'L7P2'])
const GENERIC_ERRORS = new Set(['', 'compilation', 'runtime', 'limit'])

// Read-time view of saved attempts; stored rows are never changed.
export function describeAttempts(attempts, progress) {
  const credited = new Set()
  for (const record of list(progress)) {
    const completedAt = time(record.completed_at)
    if (!GAME_VERIFIED.has(record.activity_id) || record.status !== 'completed' || record.learning_evidence?.verified !== true || completedAt === null) continue
    const runs = list(attempts).filter(row => row.user_id === record.user_id && row.activity_id === record.activity_id && row.execution_status === 'success' && time(row.attempted_at) !== null && time(row.attempted_at) <= completedAt)
    // Credit only the run whose game was completed, never every successful run.
    if (runs.length && !runs.some(row => row.passed_validation)) credited.add(runs.reduce((a, b) => time(b.attempted_at) >= time(a.attempted_at) ? b : a).attempt_id)
  }
  return list(attempts).map(({ error_code: code, ...row }) => ({
    ...row,
    ...(credited.has(row.attempt_id) ? { passed_validation: true } : {}),
    ...(row.execution_status !== 'success' && code && !/_UNKNOWN$/.test(code) && GENERIC_ERRORS.has(row.error_type ?? '') ? { error_type: code.toLowerCase() } : {}),
  }))
}

export function eligibleAttempts(attempts, userId) {
  const seen = new Set(), eligible = []
  let excluded = 0, duplicates = 0
  for (const row of list(attempts)) {
    if (row.user_id !== userId) continue
    if (!row.attempt_id || seen.has(row.attempt_id)) { duplicates++; continue }
    seen.add(row.attempt_id)
    if (!['success', 'compile_error', 'runtime_error'].includes(row.execution_status) || time(row.attempted_at) === null || /(?:system|infrastructure|network|provider|service|polling|retry)/i.test(row.error_type ?? '')) { excluded++; continue }
    eligible.push(row)
  }
  return { attempts: eligible.sort((a, b) => time(a.attempted_at) - time(b.attempted_at) || a.attempt_id.localeCompare(b.attempt_id)), excluded, duplicates }
}

export function executionSummary(attempts) {
  const count = test => attempts.filter(test).length
  const passed = row => row.execution_status === 'success' && row.passed_validation === true
  const success = count(row => row.execution_status === 'success'), validation = count(passed)
  const compilation = count(row => row.execution_status === 'compile_error'), runtime = count(row => row.execution_status === 'runtime_error')
  return { total: attempts.length, successful: success, validationPasses: validation, compilationErrors: compilation, runtimeErrors: runtime, programmingErrors: compilation + runtime, successRate: rate(success, attempts.length), validationRate: rate(validation, attempts.length), distribution: [
    { id: 'validated', label: 'Ran and passed validation', count: validation },
    { id: 'unvalidated', label: 'Ran; task not yet validated', count: success - validation },
    { id: 'compilation', label: 'Compilation errors', count: compilation },
    { id: 'runtime', label: 'Runtime errors', count: runtime },
  ].map(item => ({ ...item, percentage: rate(item.count, attempts.length) })) }
}

export function recoverySummary(attempts) {
  const groups = Map.groupBy(attempts.toSorted((a, b) => time(a.attempted_at) - time(b.attempted_at) || a.attempt_id.localeCompare(b.attempt_id)), row => row.activity_id)
  const withErrors = [], recovered = [], persistent = []
  for (const [id, rows] of groups) {
    let errorAt = null, streak = 0, recoveryAt = null, persistentAt = null, lastUnsuccessfulAt = null
    for (const row of rows) {
      const passed = row.execution_status === 'success' && row.passed_validation === true
      if (passed) {
        if (errorAt !== null && time(row.attempted_at) > errorAt && !recoveryAt) recoveryAt = row.attempted_at
        if (streak >= 3 && time(row.attempted_at) > lastUnsuccessfulAt && !persistentAt) persistentAt = row.attempted_at
        streak = 0
      } else { streak++; lastUnsuccessfulAt = time(row.attempted_at) }
      if (['compile_error', 'runtime_error'].includes(row.execution_status)) errorAt ??= time(row.attempted_at)
    }
    if (errorAt !== null) withErrors.push(id)
    if (recoveryAt) recovered.push({ activityId: id, earnedAt: recoveryAt })
    if (persistentAt) persistent.push({ activityId: id, earnedAt: persistentAt })
  }
  return { activitiesWithErrors: withErrors.length, recovered, persistent, rate: rate(recovered.length, withErrors.length) }
}

export function performanceIndex(completion, stats, recovery, settings = ANALYTICS_DEFAULTS) {
  if (completion === null || stats.total < settings.minimumAttempts || stats.successRate === null) return { value: null, minimumAttempts: settings.minimumAttempts }
  const { weights } = settings
  const denominator = weights.completion + weights.execution + (recovery.activitiesWithErrors ? weights.recovery : 0)
  return { value: denominator > 0 ? Math.round((weights.completion * completion + weights.execution * stats.successRate + (recovery.activitiesWithErrors ? weights.recovery * recovery.rate : 0)) / denominator * 10) / 10 : null, minimumAttempts: settings.minimumAttempts }
}

export function filterAttempts(attempts, activities, levels, filters, now) {
  const day = new Date(now).toISOString().slice(0, 10)
  const start = filters.range === 'all' ? -Infinity : Date.parse(`${day}T00:00:00Z`) - ((filters.range === '7d' ? 7 : 30) - 1) * 86400000
  const end = Date.parse(`${day}T00:00:00Z`) + 86400000
  const levelMap = new Map(levels.map(row => [row.level_id, row]))
  const activityMap = new Map(activities.map(row => [row.activity_id, row]))
  return attempts.filter(row => {
    const activity = activityMap.get(row.activity_id), level = levelMap.get(activity?.level_id)
    return time(row.attempted_at) >= start && time(row.attempted_at) < end && (!filters.world || level?.world_id === filters.world) && (!filters.concept || activity?.level_id === filters.concept)
  })
}

export function buildAnalytics(snapshot, userId, { filters = { range: 'all' }, now = Date.now(), settings = {} } = {}) {
  const config = { ...ANALYTICS_DEFAULTS, ...settings, weights: { ...ANALYTICS_DEFAULTS.weights, ...settings.weights } }
  const worlds = list(snapshot.worlds).toSorted(order)
  const worldOrder = new Map(worlds.map((row, index) => [row.world_id, index]))
  const levels = list(snapshot.levels).toSorted((a, b) => (worldOrder.get(a.world_id) ?? 999) - (worldOrder.get(b.world_id) ?? 999) || order(a, b))
  const levelOrder = new Map(levels.map((row, index) => [row.level_id, index]))
  const activities = list(snapshot.activities).toSorted((a, b) => (levelOrder.get(a.level_id) ?? 999) - (levelOrder.get(b.level_id) ?? 999) || order(a, b))
  const progress = list(snapshot.progress).filter(row => row.user_id === userId)
  const records = new Map(progress.map(row => [row.activity_id, row]))
  const completed = id => records.get(id)?.status === 'completed'
  const owned = eligibleAttempts(snapshot.attempts, userId)
  const allAttempts = owned.attempts
  const attempts = filterAttempts(allAttempts, activities, levels, filters, now)
  const required = activities.filter(row => row.is_active === true)
  const mappedProgress = progress.map(row => ({ activityId: row.activity_id, status: row.status }))
  const completion = completionProgress({ activities, progress: mappedProgress })
  const completionPercentage = rate(completion.completed, completion.total)
  const completedLevels = levels.filter(level => {
    const requirements = required.filter(row => row.level_id === level.level_id)
    return level.is_active && requirements.length > 0 && requirements.every(row => completed(row.activity_id))
  })
  const completedWorlds = worlds.filter(world => {
    const requirements = required.filter(row => levels.some(level => level.level_id === row.level_id && level.world_id === world.world_id))
    return world.is_active && requirements.length > 0 && requirements.every(row => completed(row.activity_id))
  })
  const xp = required.filter(row => completed(row.activity_id)).reduce((sum, row) => sum + (row.phase === 1 ? config.phase1Xp : config.phase2Xp), 0) + completedLevels.length * config.levelXp + completedWorlds.length * config.worldXp
  const available = activities.filter(row => {
    if (!row.is_active || !levels.some(level => level.level_id === row.level_id && level.is_active && worlds.some(world => world.world_id === level.world_id && world.is_active))) return false
    try { ensureActivityOpen(row, progress); return true } catch { return false }
  })
  const availableIds = new Set(available.map(row => row.activity_id))
  const recent = allAttempts.toReversed().find(row => availableIds.has(row.activity_id))
  const recentAccess = progress.filter(row => availableIds.has(row.activity_id) && time(row.last_accessed_at) !== null).toSorted((a, b) => time(b.last_accessed_at) - time(a.last_accessed_at))[0]
  const resumeId = recent?.activity_id ?? recentAccess?.activity_id ?? available.find(row => !completed(row.activity_id))?.activity_id ?? available[0]?.activity_id ?? null
  const stats = executionSummary(attempts), allStats = executionSummary(allAttempts), recovery = recoverySummary(attempts), allRecovery = recoverySummary(allAttempts)
  const trend = [...Map.groupBy(attempts, row => new Date(row.attempted_at).toISOString().slice(0, 10))].map(([date, rows]) => ({ date, ...executionSummary(rows) }))
  const activityRows = activities.map(activity => {
    const level = levels.find(row => row.level_id === activity.level_id), record = records.get(activity.activity_id)
    let objectives = null
    try {
      const snapshot = progressSnapshot({ activity, progress })
      if (snapshot.objectives.length) objectives = { completed: snapshot.objectives.filter(row => row.complete).length, total: snapshot.objectives.length }
    } catch { /* No supported objective evidence: never invent it. */ }
    const after = activities.slice(activities.indexOf(activity) + 1).find(row => availableIds.has(row.activity_id))
    return { id: activity.activity_id, title: activity.title, levelId: activity.level_id, levelTitle: level?.title ?? activity.level_id, worldId: level?.world_id ?? null, phase: activity.phase, active: activity.is_active, type: activity.activity_type, completed: completed(activity.activity_id), completedAt: time(record?.completed_at) === null ? null : record.completed_at, available: availableIds.has(activity.activity_id), objectives, stats: executionSummary(attempts.filter(row => row.activity_id === activity.activity_id)), nextActivityId: after?.activity_id ?? null, reward: completed(activity.activity_id) && activity.is_active ? { activity: activity.phase === 1 ? config.phase1Xp : config.phase2Xp, level: completedLevels.some(row => row.level_id === activity.level_id) ? config.levelXp : 0, world: completedWorlds.some(row => row.world_id === level?.world_id) ? config.worldXp : 0 } : null }
  })
  const conceptRows = levels.map(level => {
    const rows = activityRows.filter(row => row.levelId === level.level_id), active = rows.filter(row => row.active)
    const phases = [1, 2].map(phase => {
      const required = active.filter(row => row.phase === phase)
      return { phase, completed: required.filter(row => row.completed).length, total: required.length }
    })
    const objectiveRows = active.filter(row => row.objectives)
    return { id: level.level_id, title: level.title, worldId: level.world_id, active: level.is_active, phases, objectives: objectiveRows.length ? { completed: objectiveRows.reduce((sum, row) => sum + row.objectives.completed, 0), total: objectiveRows.reduce((sum, row) => sum + row.objectives.total, 0), partialCoverage: objectiveRows.length !== active.length } : null, stats: executionSummary(attempts.filter(row => rows.some(activity => activity.id === row.activity_id))), status: !level.is_active || !active.length ? 'Coming soon' : active.every(row => row.completed) ? 'Completed' : active.some(row => row.available) ? 'In progress' : 'Locked', revisitId: active.find(row => row.available && !row.completed)?.id ?? active.find(row => row.available)?.id ?? null, activities: rows.map(row => row.id) }
  })
  const errors = [...Map.groupBy(attempts.filter(row => row.execution_status !== 'success'), row => row.error_type || (row.execution_status === 'compile_error' ? 'compilation' : 'runtime'))].map(([category, rows]) => ({ category, count: rows.length })).sort((a, b) => b.count - a.count)
  const recommendations = []
  function recommend(activity, reason, title, text) {
    if (!activity?.available || recommendations.some(row => row.activityId === activity.id && row.reason === reason)) return
    recommendations.push({ activityId: activity.id, reason, title, text })
  }
  for (const activity of activityRows.filter(row => row.available)) {
    const rows = attempts.filter(row => row.activity_id === activity.id)
    if (rows.filter(row => /incompatible.*type|type.*mismatch/i.test(row.error_type ?? '')).length >= 2) {
      const variables = activityRows.find(row => row.available && row.phase === 1 && /variable/i.test(row.levelTitle))
      recommend(variables ?? activity, 'types', 'Practise choosing data types', 'You have met type-conversion questions more than once. Revisit how Java stores different kinds of values.')
    }
    if (rows.some(row => /array.*index|index.*bounds/i.test(row.error_type ?? ''))) {
      const arrays = activityRows.find(row => row.available && row.phase === 1 && /array/i.test(row.levelTitle))
      recommend(arrays ?? activity, 'indexes', 'Explore array slots again', 'Try the visual array activity to practise matching a slot to its index.')
    }
    const finishedInGame = activity.completed && GAME_VERIFIED.has(activity.id)
    if (!finishedInGame && activity.stats.successful - activity.stats.validationPasses >= 3) recommend(activity, 'task', 'Your code runs; check Your Task', 'Java can run successfully while a task still has objectives to explore. Compare the result with Your Task.')
    if (!finishedInGame && rows.slice(-3).length === 3 && rows.slice(-3).every(row => !(row.execution_status === 'success' && row.passed_validation))) recommend(activity, 'stuck', 'Try a different clue', 'Another explanation can help. Try a predefined hint or ask Dunia Assist about the part that feels unclear.')
    if (recovery.recovered.some(row => row.activityId === activity.id)) recommend(activity, 'recovery', 'Recognise your debugging progress', 'A validation pass came after an earlier programming error in this activity. Revisit the idea and notice what you understand now.')
  }
  if (!recommendations.length) recommend(activityRows.find(row => row.id === resumeId), 'explore', completion.completed === completion.total ? 'Keep exploring Java' : 'Take your next step', 'Continue at your own pace. You can ask conceptual questions whenever you need another explanation.')
  const achievements = []
  function achievement(id, name, description, condition, earned, earnedAt, icon) { achievements.push({ id, name, description, condition, earned: Boolean(earned), earnedAt: earned && earnedAt ? earnedAt : null, icon }) }
  const first = required[0]
  achievement('hello', 'Hello, Java!', 'Your Java journey has begun.', 'Complete the first available activity.', first && completed(first.activity_id), records.get(first?.activity_id)?.completed_at, 'inputOutput')
  const conceptAwards = [ ['variables', 'Variable Keeper', /variable/i, 'variables'], ['operators', 'Number Cruncher', /operator/i, 'mathStrings'], ['decisions', 'Decision Maker', /condition|switch|decision|if statement/i, 'conditionals'], ['loops', 'Loop Master', /loop/i, 'loops'], ['arrays', 'Array Explorer', /array/i, 'arrays'] ]
  for (const [id, name, pattern, icon] of conceptAwards) {
    const matches = levels.filter(row => pattern.test(row.title)), requirements = required.filter(row => matches.some(level => level.level_id === row.level_id))
    achievement(id, name, 'Another Java concept to celebrate.', `Complete all currently required ${matches.map(row => row.title).join(' / ') || id} activities.`, requirements.length && requirements.every(row => completed(row.activity_id)), latestDate(requirements.map(row => records.get(row.activity_id))), icon)
  }
  achievement('debugging', 'Bug Buster', 'An error became another chance to learn.', 'Pass validation after an earlier programming error in the same activity.', allRecovery.recovered.length, allRecovery.recovered.map(row => row.earnedAt).sort()[0], 'trophy')
  achievement('persistence', 'Never Give Up', 'You kept exploring another way forward.', 'Pass validation after at least three consecutive attempts without a validation pass in one activity.', allRecovery.persistent.length, allRecovery.persistent.map(row => row.earnedAt).sort()[0], 'trophy')
  const worldDates = completedWorlds.map(world => latestDate(required.filter(row => levels.some(level => level.level_id === row.level_id && level.world_id === world.world_id)).map(row => records.get(row.activity_id))))
  achievement('world', 'Dunia Explorer', 'You explored a whole Dunia.', 'Complete all required activities in any available Dunia.', completedWorlds.length, worldDates.length && worldDates.every(Boolean) ? worldDates.sort()[0] : null, 'trophy')
  achievement('adventurer', 'Java Adventurer', 'Celebrate your learning, then keep experimenting.', 'Complete all currently available required activities.', completion.total && completion.completed === completion.total, latestDate(required.map(row => records.get(row.activity_id))), 'trophy')
  const profile = list(snapshot.profiles).find(row => row.user_id === userId)
  return { generatedAt: new Date(now).toISOString(), filters, overview: { displayName: profile?.display_name || 'learner', ...completion, percentage: completionPercentage, xp, rank: Math.floor(xp / config.rankStep) + 1, xpToNextRank: config.rankStep - xp % config.rankStep, resumeId, allCompleted: completion.total > 0 && completion.completed === completion.total, performanceIndex: performanceIndex(completionPercentage, allStats, allRecovery, config) }, stats, trend, recovery, errors, activities: activityRows, concepts: conceptRows, worlds: worlds.map(row => ({ id: row.world_id, title: row.title, active: row.is_active })), achievements, recommendations: recommendations.slice(0, 6), configuration: { ...config, timezone: 'UTC' }, dataQuality: { excludedAttempts: owned.excluded, duplicateRecords: owned.duplicates, detailedErrorsAvailable: false, notes: ['Rates exclude known infrastructure failures and duplicate attempt IDs.', 'Error categories use the labels saved with each attempt; older runs may only say compilation or runtime.', 'Recovery means validation followed an earlier error in the same activity; it does not establish independent correction of that exact error.', 'XP and achievements are derived once from current required completions. Historical reward dates are shown only when saved timestamps support them.'] } }
}
