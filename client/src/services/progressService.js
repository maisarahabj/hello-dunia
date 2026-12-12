import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { mapProgress } from '../models/progressModel.js'

// General progress remains read-only; L6P1 has a narrowly scoped completion RPC below.
export async function getMyProgress(userId) {
  const { data, error } = await requireSupabase()
    .from(TABLES.progress)
    .select('progress_id,user_id,activity_id,status,attempts_count,best_score,last_accessed_at,completed_at')
    .eq('user_id', userId)
  if (error) throw error
  return (data ?? []).map(mapProgress)
}

// Visual exploration reports endpoint arrivals; no Java execution attempts are created.
export async function completeTraffic(colours) {
  const { data, error } = await requireSupabase().rpc('complete_l6p1', { colours })
  if (error) throw new Error(`Completion could not be saved. ${error.message}`)
  return data
}
