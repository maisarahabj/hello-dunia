// Presentation summaries only. Completion and unlocking remain server-owned.
export function canOpenActivity(activity, progress) {
  if (activity.is_active !== true) return false
  // The backend allows every signed-in learner to open the first lesson.
  if (activity.activity_id === 'L1P1' && !activity.prerequisite_activity_id) return true
  const own = progress.find(record => record.activityId === activity.activity_id)
  // Keep historical completions available, but an old unlocked row must not
  // bypass the newly released Level 6 Switch prerequisite.
  if (activity.activity_id === 'L7P1' && activity.prerequisite_activity_id === 'L6P202' && own?.status !== 'completed') return progress.some(record => record.activityId === 'L6P202' && record.status === 'completed')
  return ['unlocked', 'completed'].includes(own?.status) || Boolean(activity.prerequisite_activity_id && progress.some(record => record.activityId === activity.prerequisite_activity_id && record.status === 'completed'))
}

export function worldProgress(worldId, levels, activities, progress) {
  const worldLevels = levels.filter(level => level.worldId === worldId)
  const records = new Map(progress.map(record => [record.activityId, record]))
  const summaries = worldLevels.map(level => {
    // Unreleased phases are not requirements; retain historical completions.
    const phases = activities.filter(activity => activity.level_id === level.levelId &&
      (activity.is_active === true || records.get(activity.activity_id)?.status === 'completed'))
    const completed = phases.length > 0 && phases.every(activity => records.get(activity.activity_id)?.status === 'completed')
    const available = level.isActive && phases.some(activity => canOpenActivity(activity, progress))
    return { ...level, completed, available }
  })
  const completed = summaries.filter(level => level.completed).length
  const available = summaries.some(level => level.available)
  return { levels: summaries, completed, total: summaries.length, available,
    status: completed === summaries.length && summaries.length > 0 ? 'COMPLETED' : available ? 'IN PROGRESS' : 'LOCKED' }
}
