import { requireSupabase } from '../lib/supabaseClient.js'
import { requestJavaExecution } from '../features/editor/executionClient.js'

export async function runJava(sourceCode, options) {
  const { data, error } = await requireSupabase().auth.getSession()
  if (error) throw error
  return requestJavaExecution(sourceCode, data.session?.access_token, options)
}
