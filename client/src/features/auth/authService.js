import { requireSupabase } from '../../lib/supabaseClient.js'

export async function signIn(email, password) {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}
export async function signUp(email, password, displayName) {
  const { data, error } = await requireSupabase().auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  })
  if (error) throw error
  return data
}
export async function signOut() {
  const { error } = await requireSupabase().auth.signOut()
  if (error) throw error
}
export async function getCurrentUser() {
  const { data, error } = await requireSupabase().auth.getUser()
  if (error) throw error
  return data.user
}


export async function requestPasswordReset(email) {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  if (error) throw error
}

export async function updatePassword(password) {
  const { error } = await requireSupabase().auth.updateUser({ password })
  if (error) throw error
}
