// Presentation summaries only. Completion and unlocking remain server-owned.
export function canOpenActivity(activity, progress) {
  if (activity.is_active !== true) return false
  const own = progress.find(record => record.activityId === activity.activity_id)
  return ['unlocked', 'completed'].includes(own?.status) || Boolean(activity.prerequisite_activity_id && progress.some(record => record.activityId === activity.prerequisite_activity_id && record.status === 'completed'))
}

export function worldProgress(worldId, levels, activities, progress) {
  const worldLevels = levels.filter(level => level.worldId === worldId)
  const records = new Map(progress.map(record => [record.activityId, record]))
  const summaries = worldLevels.map(level => {
    const phases = activities.filter(activity => activity.level_id === level.levelId)
    const completed = phases.length > 0 && phases.every(activity => records.get(activity.activity_id)?.status === 'completed')
    const available = level.isActive && phases.some(activity => canOpenActivity(activity, progress))
    return { ...level, completed, available }
  })
  const completed = summaries.filter(level => level.completed).length
  const available = summaries.some(level => level.available)
  return { levels: summaries, completed, total: summaries.length, available,
    status: completed === summaries.length && summaries.length > 0 ? 'COMPLETED' : available ? 'IN PROGRESS' : 'LOCKED' }
}
