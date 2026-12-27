import { canOpenActivity } from '../progress/dashboardProgress.js'

// Public curriculum copy contains no learner data or simulated completions.
export const PUBLIC_CURRICULUM = {
  profile: null,
  worlds: [
    { worldId: 'W1', title: 'The Basics', description: 'Start your journey with Java fundamentals. Learn the building blocks of every program.', isActive: true },
    { worldId: 'W2', title: 'Logic', description: 'Make decisions and repeat actions. Build smart and dynamic programs.', isActive: true },
    { worldId: 'W3', title: 'OOP', description: 'Think in objects. Build bigger, better and reusable programs.', isActive: false },
  ],
  levels: [], activities: [], progress: [],
}

export function completionProgress({ activities = [], progress = [] } = {}) {
  const released = new Set(activities.filter(activity => activity.is_active === true).map(activity => activity.activity_id))
  const completed = new Set(progress.filter(record => released.has(record.activityId) && record.status === 'completed').map(record => record.activityId))
  return { completed: completed.size, total: released.size }
}

export function resumeActivity({ activities = [], progress = [], levels = [], lastAttempt = null } = {}) {
  const available = activities.filter(activity => canOpenActivity(activity, progress))
  const byId = new Map(available.map(activity => [activity.activity_id, activity]))
  if (lastAttempt && byId.has(lastAttempt.activityId)) return lastAttempt.activityId
  const recent = progress.filter(record => byId.has(record.activityId) && Number.isFinite(Date.parse(record.lastAccessedAt)))
    .sort((a, b) => Date.parse(b.lastAccessedAt) - Date.parse(a.lastAccessedAt))
  if (recent.length) return recent[0].activityId
  const order = new Map(levels.map((level, index) => [level.levelId, index]))
  available.sort((a, b) => (order.get(a.level_id) ?? 999) - (order.get(b.level_id) ?? 999) || a.phase - b.phase || a.activity_id.localeCompare(b.activity_id))
  return available.find(activity => !progress.some(record => record.activityId === activity.activity_id && record.status === 'completed'))?.activity_id ?? available[0]?.activity_id ?? null
}
