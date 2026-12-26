export const LEVELS = {
  1: 'CONCEPTUAL GUIDANCE: explain the relevant Java principle. Do not say which part of their work is affected.',
  2: 'FOCUSED GUIDANCE: name the area or line to investigate and what kind of thing to check there. Do not state the misconception outright.',
  3: 'TARGETED GUIDANCE: explain the specific misconception and end with one guiding question. Do not state the correction. If you already did this, rephrase, use a new analogy, or give a clearly different example.',
}
const HELPING = ['debugging', 'interaction', 'solution_request', 'general']

// Identifies the difficulty, not the run: the same mistake on another run keeps
// its key, and a different mistake starts again at level 1.
export function problemKey({ attempts, objectives }) {
  const latest = attempts[0]
  if (latest) {
    const first = latest.diagnostics[0]
    if (first) return `error:${first.errorCode}:${first.message}`.slice(0, 200)
    if (latest.outcome === 'success' && !latest.taskPassed) return `task:${latest.taskMessages[0] ?? 'incomplete'}`.slice(0, 200)
    return 'none'
  }
  const open = objectives.find(item => !item.complete)
  return open ? `objective:${open.id}`.slice(0, 200) : 'none'
}

// `events` is the shared history of AI replies and predefined hints, oldest first.
export function assistanceLevel({ category, wantsMore, key, events, latestAttemptId }) {
  if (category === 'conceptual') return 1
  const earlier = events.filter(event => event.kind === 'reply' && event.problem_key === key && HELPING.includes(event.request_category) && !event.fallback)
  const hintsSeen = new Set(events.filter(event => event.kind === 'hint').map(event => event.hint_id)).size
  if (!earlier.length) return hintsSeen >= 2 && wantsMore ? 2 : 1
  const last = earlier.at(-1)
  // Asking for more, or trying again and meeting the same problem, moves on.
  const triedAgain = Boolean(latestAttemptId && last.attempt_id && last.attempt_id !== latestAttemptId)
  return Math.min(3, (last.assistance_level ?? 1) + (wantsMore || triedAgain ? 1 : 0))
}
