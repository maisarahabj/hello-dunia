import { locateMainBody } from '../../../shared/variablesContract.mjs'

// Keeps the latest runs of this server session. It covers databases where the
// executionattempts code/details columns have not been added yet.
const recent = new Map()
const MAX_LEARNERS = 500

export function rememberAttempt(userId, activityId, attempt) {
  const key = `${userId}:${activityId}`
  const list = [attempt, ...(recent.get(key) ?? [])].slice(0, 2)
  recent.delete(key); recent.set(key, list)
  if (recent.size > MAX_LEARNERS) recent.delete(recent.keys().next().value)
}

export async function latestAttempts(db, userId, activityId) {
  const query = columns => db(`executionattempts?user_id=eq.${encodeURIComponent(userId)}&activity_id=eq.${encodeURIComponent(activityId)}&select=attempt_id,execution_status,error_type,passed_validation,attempted_at${columns}&order=attempted_at.desc&limit=2`)
  let stored
  try { stored = await query(',submitted_code,details') }
  catch (error) { if (error.databaseCode !== '42703') throw error; stored = await query('') }
  const remembered = recent.get(`${userId}:${activityId}`) ?? []
  const merged = [...remembered, ...(stored ?? []).filter(row => !remembered.some(item => item.attempt_id === row.attempt_id))]
  return merged.sort((a, b) => Date.parse(b.attempted_at) - Date.parse(a.attempted_at)).slice(0, 2)
}

const tidy = code => code.replace(/\r\n?/g, '\n').split('\n').map(line => line.trimEnd()).join('\n').trim()

// Some activities submit only main()'s body, while the editor holds the class.
export function compareWithEditor(editorCode, submittedCode) {
  if (typeof editorCode !== 'string' || typeof submittedCode !== 'string') return { changed: null, lineOffset: 0 }
  if (tidy(editorCode) === tidy(submittedCode)) return { changed: false, lineOffset: 0 }
  try {
    const { body, line } = locateMainBody(editorCode)
    if (tidy(body) === tidy(submittedCode)) return { changed: false, lineOffset: line - 1 }
  } catch { /* The editor holds a snippet or a different class layout. */ }
  return { changed: true, lineOffset: null }
}
