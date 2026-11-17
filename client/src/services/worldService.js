import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { mapWorld } from '../models/worldModel.js'
import { mapLevel } from '../models/levelModel.js'

export async function listWorlds() {
  const { data, error } = await requireSupabase()
    .from(TABLES.worlds)
    .select('world_id,title,description,sequence_no,is_active')
    .order('sequence_no')
  if (error) throw error
  return (data ?? []).map(mapWorld)
}

export async function listLevels(worldId) {
  const { data, error } = await requireSupabase()
    .from(TABLES.levels)
    .select('level_id,world_id,title,description,sequence_no,is_active')
    .eq('world_id', worldId)
    .order('sequence_no')
  if (error) throw error
  return (data ?? []).map(mapLevel)
}
