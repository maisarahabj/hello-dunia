import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { getMyProfile } from './profileService.js'
import { getMyProgress } from './progressService.js'
import { listWorlds, listLevels } from './worldService.js'

export async function loadDashboard(userId) {
  const [profile, progress, worlds, result] = await Promise.all([
    getMyProfile(userId), getMyProgress(userId), listWorlds(),
    requireSupabase().from(TABLES.activities)
      .select('activity_id,level_id,phase,is_active,prerequisite_activity_id').order('phase'),
  ])
  if (result.error) throw result.error
  if (!profile) throw new Error('Your learner profile could not be found. Please contact your administrator.')
  const levels = (await Promise.all(worlds.map(world => listLevels(world.worldId)))).flat()
  return { profile, progress, worlds, levels, activities: result.data ?? [] }
}
