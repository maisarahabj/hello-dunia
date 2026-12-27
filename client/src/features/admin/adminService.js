import { apiUrl } from '../../lib/apiUrl.js'
import { activityRequest } from '../../services/activitySessionService.js'
import { requireSupabase } from '../../lib/supabaseClient.js'

export function adminQuery(filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value !== '' && value != null) params.set(key, String(value))
  return params.toString()
}
export const getAdminReport = (path, signal) => activityRequest(path, { signal })
export async function downloadAdminCsv(name, filters = {}) {
  const { data, error } = await requireSupabase().auth.getSession()
  if (error) throw error
  if (!data.session) throw new Error('Sign in again to export this report.')
  const response = await fetch(apiUrl(`/api/admin/exports/${name}.csv?${adminQuery(filters)}`), { headers: { Authorization: `Bearer ${data.session.access_token}` } })
  if (!response.ok) throw Object.assign(new Error(response.status === 403 ? 'Administrator access is required for exports.' : 'The report could not be exported. Please try again.'), { status: response.status })
  const url = URL.createObjectURL(await response.blob()), link = document.createElement('a')
  link.href = url; link.download = `${name}.csv`; document.body.append(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
