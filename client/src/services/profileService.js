import { requireSupabase } from '../lib/supabaseClient.js'
import { TABLES } from '../lib/tableNames.js'
import { mapProfile } from '../models/profileModel.js'

// Pass the signed-in Auth user's ID. Database RLS enforces row access.
// No visible profile returns null, so the UI can handle a missing profile explicitly.
export async function getMyProfile(userId) {
  const { data, error } = await requireSupabase()
    .from(TABLES.profiles)
    .select('user_id,display_name,role,avatar_url,created_at,updated_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data ? mapProfile(data) : null
}
