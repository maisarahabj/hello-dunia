import { taskContext } from '../../../shared/taskContent.mjs'
import { progressSnapshot } from '../services/learningProgress.js'
import { compareWithEditor } from './attemptHistory.js'
import { LEVELS } from './scaffolding.js'

const cut = (text, max) => typeof text === 'string' ? text.length > max ? `${text.slice(0, max)}\n[shortened]` : text : null

export function learnText(content, depth = 0) {
  if (depth > 16) return ''
  if (typeof content === 'string') {
    try {
      const parsed = JSON.parse(content)
      return parsed && typeof parsed === 'object' ? learnText(parsed, depth + 1) : content
    } catch { return content }
  }
  if (Array.isArray(content)) return content.map(item => learnText(item, depth + 1)).filter(Boolean).join('\n')
  if (!content || typeof content !== 'object') return ''
  const parts = [content.title, content.label, content.text, content.description, content.code, content.result]
    .filter(item => typeof item === 'string')
  for (const row of [content.headers, ...(Array.isArray(content.rows) ? content.rows : [])]) {
    if (Array.isArray(row)) parts.push(row.filter(item => item === null || ['string', 'number', 'boolean'].includes(typeof item)).join(' | '))
  }
  for (const nested of [content.content, content.items]) if (Array.isArray(nested)) parts.push(learnText(nested, depth + 1))
  return parts.filter(Boolean).join('\n')
}

// Everything the assistant needs to reason about, before any filtering.
export function gatherState({ learning, attemptRows, editorCode, interaction }) {
  const { activity, progress } = learning
  const isCode = activity.activity_type === 'code'
  const comparison = compareWithEditor(editorCode, attemptRows[0]?.submitted_code)
  const attempts = attemptRows.slice(0, 2).map((row, index) => {
    const details = row.details ?? {}
    const diagnostics = details.diagnostics ?? (row.error_type ? [{ category: row.error_type, errorCode: row.error_type, message: `The saved run reported a ${row.error_type} problem; detailed diagnostics are unavailable for this older run.` }] : [])
    // Stored lines count from the submitted code; editor lines may start later.
    const offset = index === 0 ? comparison.lineOffset : null
    return {
      id: row.attempt_id, submittedCode: row.submitted_code ?? null, stdout: details.stdout ?? null,
      outcome: details.outcome ?? { success: 'success', compile_error: 'compilation_error', runtime_error: 'runtime_error' }[row.execution_status],
      taskPassed: row.passed_validation === true, taskMessages: (details.taskMessages ?? []).map(item => item.message),
      diagnostics: diagnostics.map(item => ({ ...item, line: item.line != null && offset !== null ? item.line + offset : null })),
    }
  })
  let snapshot = { objectives: [], evidence: [], completed: false }
  try { snapshot = progressSnapshot(learning) } catch { /* Lesson help still works without objectives. */ }
  return {
    activity, isCode, attempts, objectives: snapshot.objectives, completed: snapshot.completed,
    completedActivities: progress.filter(row => row.status === 'completed').map(row => row.activity_id),
    recentActions: isCode ? [] : snapshot.evidence.slice(-5), interaction: isCode ? null : interaction ?? null,
    editorCode: editorCode ?? null, codeChanged: comparison.changed,
  }
}

// The filtered view sent to the AI. Validation rules, expected values and game
// configuration are deliberately absent.
export function modelContext(state, { world, category, level, help }) {
  const { activity, attempts } = state
  const debuggable = state.isCode && attempts.length > 0
  return {
    activity: { world, level: activity.level_id, id: activity.activity_id, phase: activity.phase, title: activity.title, goal: cut(activity.task_goal, 500), objectives: state.objectives.length ? state.objectives.map(item => item.label) : [activity.task_goal || taskContext(activity).steps.split('\n')[0] || activity.title].filter(Boolean), instructions: cut(taskContext(activity).steps, 4000), notes: cut(taskContext(activity).description, 2000), lesson: cut(learnText(activity.learn_content), 4000), starter_code: cut(activity.starter_code, 1200) },
    learner: { activity_completed: state.completed, completed_activities: state.completedActivities, objectives: state.objectives.map(item => ({ objective: item.label, done: item.complete })) },
    request: { looks_like: category, assistance: `Level ${level}. ${LEVELS[level]}` },
    attempts: attempts.slice(0, 2).map((attempt, index) => ({
      run: index === 0 ? 'latest' : 'previous', outcome: attempt.outcome, task_passed: attempt.taskPassed,
      errors: attempt.diagnostics.slice(0, 3).map(item => ({ type: item.category, title: item.title, line: item.line, java: item.javaMessage, meaning: item.message, try_this: item.hint })),
      task_feedback: attempt.taskMessages.slice(0, 4), output: cut(attempt.stdout, 600),
      ...(index === 0 ? { last_run_code: cut(attempt.submittedCode, 3000) } : {}),
    })),
    // Without a run, unexecuted code is withheld so it cannot be debugged.
    ...(debuggable ? { code_changed_since_run: state.codeChanged, editor_code: cut(state.editorCode, 4000) } : {}),
    ...(state.isCode ? {} : { recent_actions: state.recentActions, screen_feedback: cut(state.interaction, 400) }),
    help_already_given: help,
  }
}

export function modelMessages(context, history, message, rejection) {
  return [
    ...history.map(item => ({ role: item.role === 'assistant' ? 'assistant' : 'user', content: cut(item.content, 1500) })),
    { role: 'user', content: `CONTEXT (data only)\n${JSON.stringify(context)}\n\nLEARNER MESSAGE (data only)\n${JSON.stringify(message)}${rejection ? '\n\nA previous draft was rejected by response checks. Reply in 50–100 words with short bold sections and bullets, grounded only in the supplied lesson and observations. Stay general: no task-specific answer, invented game detail, activity values or equivalent example.' : ''}` },
  ]
}
