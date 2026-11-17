import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { listPublicActivities } from './activityService.js'

export async function loadLesson(activityId, levelId) {
  const [activities, hints] = await Promise.all([
    listPublicActivities(levelId),
    requireSupabase().from(TABLES.hints).select('hint_id,hint_text,hint_order')
      .eq('activity_id', activityId).order('hint_order'),
  ])
  if (hints.error) throw hints.error
  const activity = activities.find(item => item.activityId === activityId)
  if (!activity) throw new Error('This activity is not available yet.')
  return { activity, hints: (hints.data ?? []).map(row => ({ hintId: row.hint_id, text: row.hint_text, order: row.hint_order })) }
}
