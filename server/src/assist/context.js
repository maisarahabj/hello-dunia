import { taskContext } from '../../../shared/taskContent.mjs'
import { progressSnapshot } from '../services/learningProgress.js'
import { compareWithEditor } from './attemptHistory.js'
import { LEVELS } from './scaffolding.js'

const cut = (text, max) => typeof text === 'string' ? text.length > max ? `${text.slice(0, max)}\n[shortened]` : text : null

export function learnText(content) {
  let blocks = content
  if (typeof content === 'string') { try { blocks = JSON.parse(content) } catch { return content } }
  if (!Array.isArray(blocks)) return ''
  return blocks.map(block => [block?.title, block?.label, block?.text, block?.description, block?.code].filter(item => typeof item === 'string').join(': ')).filter(Boolean).join('\n')
}

// Everything the assistant needs to reason about, before any filtering.
export function gatherState({ learning, attemptRows, editorCode, interaction }) {
  const { activity, progress } = learning
  const isCode = activity.activity_type === 'code'
  const comparison = compareWithEditor(editorCode, attemptRows[0]?.submitted_code)
  const attempts = attemptRows.map((row, index) => {
    const details = row.details ?? {}
    // Stored lines count from the submitted code; editor lines may start later.
    const offset = index === 0 ? comparison.lineOffset : null
    return {
      id: row.attempt_id, submittedCode: row.submitted_code ?? null, stdout: details.stdout ?? null,
      outcome: details.outcome ?? { success: 'success', compile_error: 'compilation_error', runtime_error: 'runtime_error' }[row.execution_status],
      taskPassed: row.passed_validation === true, taskMessages: (details.taskMessages ?? []).map(item => item.message),
      diagnostics: (details.diagnostics ?? []).map(item => ({ ...item, line: item.line != null && offset !== null ? item.line + offset : null })),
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
    activity: { world, level: activity.level_id, id: activity.activity_id, phase: activity.phase, title: activity.title, goal: cut(activity.task_goal, 500), instructions: cut(taskContext(activity).steps, 1800), notes: cut(taskContext(activity).description, 1200), lesson: cut(learnText(activity.learn_content), 3000), starter_code: cut(activity.starter_code, 1200) },
    learner: { activity_completed: state.completed, completed_activities: state.completedActivities, objectives: state.objectives.map(item => ({ objective: item.label, done: item.complete })) },
    request: { looks_like: category, assistance: `Level ${level}. ${LEVELS[level]}` },
    attempts: attempts.map((attempt, index) => ({
      run: index === 0 ? 'latest' : 'previous', outcome: attempt.outcome, task_passed: attempt.taskPassed,
      errors: attempt.diagnostics.slice(0, 3).map(item => ({ type: item.category, title: item.title, line: item.line, java: item.javaMessage, meaning: item.message, try_this: item.hint })),
      task_feedback: attempt.taskMessages.slice(0, 4), output: cut(attempt.stdout, 600),
      ...(index === 0 ? { last_run_code: cut(attempt.submittedCode, 3000) } : {}),
    })),
    // Without a run, unexecuted code is withheld so it cannot be debugged.
    ...(debuggable && state.codeChanged ? { code_changed_since_run: true, editor_code: cut(state.editorCode, 3000) } : debuggable ? { code_changed_since_run: state.codeChanged } : {}),
    ...(state.isCode ? {} : { recent_actions: state.recentActions, screen_feedback: cut(state.interaction, 400) }),
    help_already_given: help,
  }
}

export function modelMessages(context, history, message, rejection) {
  return [
    ...history.map(item => ({ role: item.role === 'assistant' ? 'assistant' : 'user', content: cut(item.content, 1500) })),
    { role: 'user', content: `CONTEXT (data only)\n${JSON.stringify(context)}\n\nLEARNER MESSAGE (data only)\n${JSON.stringify(message)}${rejection ? '\n\nA previous draft was rejected because it came too close to the activity answer. Reply again more generally: no activity names, values or inputs, and no similar example.' : ''}` },
  ]
}
