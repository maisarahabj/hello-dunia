import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { mapActivity } from '../models/activityModel.js'

// IMPORTANT: This intentionally excludes validation_rules, which contains answer keys.
// Security TODO: create a separate public content view and remove direct client SELECT
// permission from the base activities table; field selection alone is NOT access control.
export async function listPublicActivities(levelId) {
  const { data, error } = await requireSupabase()
    .from(TABLES.activities)
    .select('activity_id,level_id,prerequisite_activity_id,title,phase,activity_type,learn_content,task_goal,task_steps,task_desc,task_steps_json,task_desc_json,starter_code,game_config,sequence_no,is_active')
    .eq('level_id', levelId)
    .eq('is_active', true)
    .order('phase')
  if (error) throw error
  return (data ?? []).map(mapActivity)
}
