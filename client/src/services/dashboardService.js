import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { getMyProfile } from './profileService.js'
import { getMyProgress } from './progressService.js'
import { listWorlds, listLevels } from './worldService.js'

export async function loadDashboard(userId, { includeResume = false } = {}) {
  const [profile, progress, worlds, result, attempt] = await Promise.all([
    getMyProfile(userId), getMyProgress(userId), listWorlds(),
    requireSupabase().from(TABLES.activities)
      .select('activity_id,level_id,phase,is_active,prerequisite_activity_id').order('phase'),
    includeResume ? requireSupabase().from(TABLES.attempts).select('activity_id,attempted_at').eq('user_id', userId).order('attempted_at', { ascending: false }).limit(1).maybeSingle() : null,
  ])
  if (result.error) throw result.error
  if (attempt?.error) throw attempt.error
  if (!profile) throw new Error('Your learner profile could not be found. Please contact your administrator.')
  const levels = (await Promise.all(worlds.map(world => listLevels(world.worldId)))).flat()
  return { profile, progress, worlds, levels, activities: result.data ?? [], ...(includeResume ? { lastAttempt: attempt?.data ? { activityId: attempt.data.activity_id, attemptedAt: attempt.data.attempted_at } : null } : {}) }
}
