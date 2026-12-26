import { compilationDiagnostics, limitDiagnostic, looksLikeCompilation, runtimeDiagnostic } from './javaDiagnostics.js'

const STAGES = {
  success: [true, true], compilation_error: [false, null], runtime_error: [true, false],
  execution_limit: [true, false], system_error: [null, null],
}

function classify(result, map) {
  const id = result.status?.id
  const raw = [result.compile_output, result.stderr].filter(Boolean).join('\n')
  if (result.bridgeFailure) return ['system_error', []]
  if (id === 3) return ['success', []]
  // Some providers report compiler errors as a runtime failure.
  if (id === 6 || (id !== 5 && looksLikeCompilation(raw))) return ['compilation_error', compilationDiagnostics(raw, map)]
  if (id === 5) return ['execution_limit', [limitDiagnostic('time')]]
  if (id === 8) return ['execution_limit', [limitDiagnostic('output')]]
  if (/memory limit/i.test(`${result.status?.description ?? ''} ${result.message ?? ''}`)) return ['execution_limit', [limitDiagnostic('memory')]]
  if ([7, 9, 10, 11, 12].includes(id)) {
    const diagnostic = runtimeDiagnostic(raw, map)
    return [diagnostic.category === 'limit' ? 'execution_limit' : 'runtime_error', [diagnostic]]
  }
  return ['system_error', []]
}

const list = value => Array.isArray(value) ? value : []

// Turns any executor's internal result into learner feedback. Java decides
// whether code runs; the activity's own validator decides whether it passes.
export function describeExecution(result, map) {
  const [outcome, diagnostics] = classify(result, map)
  const [compileOk, runtimeOk] = STAGES[outcome]
  let validationOk = null; let task = null
  if (outcome === 'success' && (result.activityValidation || result.sourceDiagnostic || result.bridgeError)) {
    const blocked = result.sourceDiagnostic ? [{ message: result.sourceDiagnostic.message, line: result.sourceDiagnostic.line ?? null }]
      : result.bridgeError ? [{ message: result.bridgeError, line: null }] : null
    validationOk = !blocked && result.activityValidation?.passed === true
    task = { partial: result.activityValidation?.partial === true, messages: blocked ?? list(result.activityValidation?.messages).map(message => ({ message, line: null })) }
  }
  return { outcome, compileOk, runtimeOk, validationOk, diagnostics, task }
}

// The only execution fields a learner's browser receives. Raw diagnostics,
// generated source and answer checks stay on the server.
export function learnerResponse(result, feedback) {
  const validation = result.activityValidation
  return {
    status: { id: result.status?.id ?? null, description: result.status?.description ?? '' },
    ...feedback,
    stdout: result.gameState?.kind==='ammo' ? '' : feedback.compileOk ? result.stdout ?? '' : '',
    errorOutput: feedback.outcome === 'success' ? result.stderr || null : null,
    truncated: list(result.truncated),
    gameState: feedback.outcome === 'success' && !result.bridgeError ? result.gameState ?? null : null,
    activityValidation: feedback.outcome === 'success' && validation ? {
      passed: feedback.validationOk === true,
      ...(Array.isArray(validation.completedSteps) && !result.bridgeError && !result.sourceDiagnostic && result.gameState ? { completedSteps: validation.completedSteps } : {}),
      ...(validation.missionId === undefined ? {} : { missionId: validation.missionId }),
      ...(validation.avatarLines === undefined ? {} : { avatarLines: validation.avatarLines, nonemptyLineCount: validation.nonemptyLineCount }),
    } : null,
  }
}

const STORED_CHARACTERS = 16384
// PostgreSQL JSON rejects NUL and broken surrogate pairs.
const storable = value => typeof value === 'string' ? value.slice(0, STORED_CHARACTERS).replaceAll('\0', '').toWellFormed() : null

// Private history for later debugging help. Contains no expected answers.
export function executionRecord(sourceCode, result, feedback) {
  return {
    submittedCode: storable(sourceCode),
    details: {
      outcome: feedback.outcome, compileOk: feedback.compileOk, runtimeOk: feedback.runtimeOk, validationOk: feedback.validationOk,
      stdout: storable(result.stdout), rawDiagnostics: storable([result.compile_output, result.stderr].filter(Boolean).join('\n')) || null,
      diagnostics: feedback.diagnostics.map(item => ({ ...item, javaMessage: storable(item.javaMessage) })),
      taskMessages: feedback.task?.messages ?? [], providerStatus: result.status?.id ?? null, memoryKb: Number.isFinite(Number(result.memory)) && result.memory != null ? Number(result.memory) : null,
    },
  }
}
