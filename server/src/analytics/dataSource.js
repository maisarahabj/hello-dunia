import { ExecutionError } from '../services/executionService.js'
import { describeAttempts } from './calculations.js'

export async function pagedAnalyticsRead(db, query, maximum = 100000) {
  const rows = []
  for (let offset = 0; offset < maximum; offset += 500) {
    const page = await db(`${query}&limit=500&offset=${offset}`)
    if (!Array.isArray(page)) throw new ExecutionError('analytics-unavailable', 503)
    rows.push(...page)
    if (page.length < 500) return rows
  }
  throw new ExecutionError('analytics-history-too-large', 503)
}

// The caller supplies an already authorised reader. Personal reads retain owner
// filters; only the separately guarded admin service supplies a privileged reader.
export async function loadAnalyticsSnapshot(db, { userId = null } = {}) {
  const owner = userId ? `user_id=eq.${encodeURIComponent(userId)}&` : ''
  const [profiles, worlds, levels, activities, progress, attempts] = await Promise.all([
    userId ? db(`profiles?${owner}select=user_id,display_name&limit=1`) : pagedAnalyticsRead(db, 'profiles?select=user_id,display_name,role,created_at&order=user_id'),
    pagedAnalyticsRead(db, 'worlds?select=world_id,title,sequence_no,is_active&order=sequence_no,world_id'),
    pagedAnalyticsRead(db, 'levels?select=level_id,world_id,title,sequence_no,is_active&order=sequence_no,level_id'),
    pagedAnalyticsRead(db, 'activities?select=activity_id,level_id,phase,title,activity_type,is_active,prerequisite_activity_id,sequence_no,validation_rules,game_config&order=sequence_no,activity_id'),
    pagedAnalyticsRead(db, `learnerprogress?${owner}select=user_id,activity_id,status,attempts_count,completed_at,last_accessed_at,learning_evidence&order=user_id,activity_id`),
    pagedAnalyticsRead(db, `executionattempts?${owner}select=attempt_id,user_id,activity_id,execution_status,error_type,error_code:details->diagnostics->0->>errorCode,passed_validation,attempted_at&order=attempted_at,attempt_id`),
  ])
  return { profiles, worlds, levels, activities, progress, attempts: describeAttempts(attempts, progress) }
}
