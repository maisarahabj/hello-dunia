// Shared by the homepage and server analytics so required-activity totals agree.
export function completionProgress({ activities = [], progress = [] } = {}) {
  const released = new Set(activities.filter(activity => activity.is_active === true).map(activity => activity.activity_id))
  const completed = new Set(progress.filter(record => released.has(record.activityId) && record.status === 'completed').map(record => record.activityId))
  return { completed: completed.size, total: released.size }
}
