import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { mapProgress } from '../models/progressModel.js'

// Read-only. A trusted backend will eventually validate completion and write scores.
export async function getMyProgress(userId) {
  const { data, error } = await requireSupabase()
    .from(TABLES.progress)
    .select('progress_id,user_id,activity_id,status,attempts_count,best_score,last_accessed_at,completed_at')
    .eq('user_id', userId)
  if (error) throw error
  return (data ?? []).map(mapProgress)
}
