import { randomUUID } from 'node:crypto'
import { ExecutionError } from '../services/executionService.js'
import { ensureActivityOpen, loadLearningContext } from '../services/learningProgress.js'
import { parseConfiguration } from '../activities/phase1Validation.js'
import { privateSafeContext, redactAssistText } from './contextPrivacy.js'
import { answerProfile } from './answerProfile.js'
import { latestAttempts } from './attemptHistory.js'
import { gatherState, modelContext, modelMessages } from './context.js'
import { memoryStore, resilientStore } from './conversationStore.js'
import { classifyRequest, needsExecution } from './eligibility.js'
import { AssistProviderError, createProvider } from './provider.js'
import { detectLanguage, say, withHint } from './responses.js'
import { findViolation } from './responseGuard.js'
import { assistanceLevel, problemKey } from './scaffolding.js'

const ACTIVITY = /^L\d{1,2}P\d{1,3}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DAY = 86400000
const HISTORY_FOR_MODEL = 8
const clean = text => text.replaceAll('\0', '').toWellFormed()

function readRequest(body) {
  const allowed = ['activityId', 'message', 'requestId', 'editorCode', 'interaction']
  const optional = (value, max) => value === undefined || value === null || (typeof value === 'string' && value.length <= max)
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !allowed.includes(key)) || !ACTIVITY.test(body.activityId ?? '') || typeof body.message !== 'string' || !body.message.trim() || body.message.length > 1000 || !UUID.test(body.requestId ?? '') || !optional(body.editorCode, 16384) || !optional(body.interaction, 600)) throw new ExecutionError('invalid-assist-question', 400)
  return { ...body, message: clean(body.message.trim()), editorCode: body.editorCode == null ? null : clean(body.editorCode), interaction: body.interaction == null ? null : clean(body.interaction) }
}

export function createAssistService(config, options = {}) {
  const settings = config.assist
  const provider = options.provider ?? createProvider(settings)
  const fallback = { active: options.store !== undefined, store: options.store ?? memoryStore() }
  const now = options.now ?? Date.now
  const pending = new Set(); const windows = new Map()
  const available = settings.enabled && provider.ready
  const status = { available, practice: available && provider.name === 'mock' }
  const credentials = [settings.apiKey, config.apiKey, config.progressSecret, config.supabaseKey]
  const storeFor = authorization => fallback.active ? fallback.store : resilientStore(config, authorization, fallback, options)

  function limit(key, max) {
    const time = now()
    for (const [id, window] of windows) if (window.reset <= time) windows.delete(id)
    const window = windows.get(key) ?? { count: 0, reset: time + 60000 }
    if (window.count >= max) throw new ExecutionError('assist-rate-limit', 429)
    window.count++; windows.set(key, window)
  }
  async function open(activityId, userId, authorization) {
    const learning = await loadLearningContext(activityId, userId, authorization, config, options)
    ensureActivityOpen(learning.activity, learning.progress)
    return learning
  }
  const approvedHints = (learning, activityId) => learning.db(`hints?activity_id=eq.${encodeURIComponent(activityId)}&select=hint_id,hint_text,hint_order&order=hint_order`)

  async function conversation(activityId, userId, authorization) {
    if (!ACTIVITY.test(activityId ?? '')) throw new ExecutionError('invalid-assist-question', 400)
    await open(activityId, userId, authorization)
    const { messages } = await storeFor(authorization).load(userId, activityId)
    return { ...status, messages: messages.map(({ role, content }) => ({ role, text: content })) }
  }

  // Predefined hints join the same history, so AI help and fallbacks build on them.
  async function recordHint(body, userId, authorization) {
    if (!ACTIVITY.test(body?.activityId ?? '') || typeof body.hintId !== 'string' || body.hintId.length > 100) throw new ExecutionError('invalid-assist-question', 400)
    limit(`hint:${userId}`, 30)
    const learning = await open(body.activityId, userId, authorization)
    const hint = (await approvedHints(learning, body.activityId)).find(item => item.hint_id === body.hintId)
    if (!hint) throw new ExecutionError('invalid-assist-question', 400)
    await storeFor(authorization).save(userId, body.activityId, { requestId: randomUUID(), event: { kind: 'hint', phase: learning.activity.phase, hint_id: hint.hint_id } })
    return { recorded: true }
  }

  async function generate(request, state, profile, earlierReplies, signal, secrets) {
    const usage = { input: 0, output: 0 }; const rejected = []
    for (let draft = 0; draft <= settings.regenerations; draft++) {
      const messages = modelMessages(request.context, request.history, request.message, rejected.length > 0)
      const result = await provider.generate({ messages, request, signal })
      usage.input += result.usage.input ?? 0; usage.output += result.usage.output ?? 0
      const violation = findViolation(result.reply, profile, { earlierReplies, selfReported: result.reveals_answer, secrets })
      if (!violation) return { reply: clean(result.reply).trim(), type: result.request_type, usage, rejected }
      rejected.push(violation)
    }
    return { reply: null, type: null, usage, rejected }
  }

  async function answer(input, userId, authorization, signal) {
    const { activityId, message } = input
    const secrets = [...credentials, authorization?.replace(/^Bearer\s+/i, '')]
    const safeMessage = redactAssistText(message, secrets)
    const started = now(); const language = detectLanguage(message)
    const learning = await open(activityId, userId, authorization)
    const store = storeFor(authorization)
    const [attemptRows, hints, history, levels, used] = await Promise.all([
      learning.activity.activity_type === 'code' ? latestAttempts(learning.db, userId, activityId) : [],
      approvedHints(learning, activityId), store.load(userId, activityId),
      learning.db(`levels?level_id=eq.${encodeURIComponent(learning.activity.level_id)}&select=world_id`),
      store.usage(userId, started - DAY),
    ])
    const state = gatherState({ learning, attemptRows, editorCode: input.editorCode, interaction: input.interaction })
    const latest = state.attempts[0]
    const facts = { isCode: state.isCode, hasAttempt: Boolean(latest), hasFailedAttempt: Boolean(latest && !latest.taskPassed) }
    const { category, wantsMore } = classifyRequest(message, facts)
    const key = problemKey(state)
    const level = assistanceLevel({ category, wantsMore, key, events: history.events, latestAttemptId: latest?.id })
    const seen = new Set(history.events.filter(item => item.kind === 'hint').map(item => item.hint_id))
    const nextHint = hints.find(hint => !seen.has(hint.hint_id)) ?? null
    const event = {
      kind: 'reply', phase: learning.activity.phase, request_category: category, assistance_level: level, problem_key: key,
      error_category: latest ? latest.diagnostics[0]?.category ?? (latest.outcome === 'system_error' ? 'system' : latest.taskPassed ? 'none' : 'validation') : 'none',
      attempt_id: latest?.id ?? null, model: null, input_tokens: null, output_tokens: null, validation_outcome: 'not_generated', rejections: [],
      blocked_solution_request: ['solution_request', 'instruction_override'].includes(category), fallback: null,
    }
    const finish = async (text, { hint = null, ...changes } = {}) => {
      Object.assign(event, changes, { latency_ms: Math.max(0, Math.round(now() - started)) })
      let saved = true
      try {
        await store.save(userId, activityId, { requestId: input.requestId, learner: safeMessage, assistant: redactAssistText(text, secrets), event })
        if (hint && !seen.has(hint.hint_id)) await store.save(userId, activityId, { requestId: randomUUID(), event: { kind: 'hint', phase: event.phase, hint_id: hint.hint_id } })
      } catch (error) { saved = false; console.warn('[assist] save failed', error.code ?? error.name) }
      return { ...status, message: { role: 'assistant', text: redactAssistText(text, secrets) }, fallback: event.fallback, codeChanged: event.request_category !== 'conceptual' && Boolean(latest) && state.codeChanged === true, saved }
    }

    if (category === 'instruction_override') return finish(say('protected', language), { validation_outcome: 'blocked_request' })
    if (needsExecution(category, facts)) return finish(say('runFirst', language), { validation_outcome: 'execution_required' })
    if (!available) return finish(withHint('unavailable', language, nextHint), { hint: nextHint, fallback: settings.enabled ? 'not_configured' : 'disabled' })
    if (used >= settings.perDay) return finish(withHint('dailyLimit', language, nextHint), { hint: nextHint, fallback: 'daily_limit' })

    const help = [...hints.filter(hint => seen.has(hint.hint_id)).map(hint => `Lesson hint: ${hint.hint_text}`), ...history.events.filter(item => item.kind === 'reply' && item.problem_key === key && item.assistance_level).slice(-3).map(item => `Level ${item.assistance_level} help on this problem`)]
    const context = modelContext(state, { world: levels[0]?.world_id ?? null, category, level, help })
    const earlierReplies = [...hints.filter(hint => seen.has(hint.hint_id)).map(hint => hint.hint_text), ...history.messages.filter(item => item.role === 'assistant').map(item => item.content)]
    let profile, result
    try { profile = answerProfile(learning.activity, parseConfiguration(learning.activity.validation_rules), parseConfiguration(learning.activity.game_config)) }
    catch { throw new ExecutionError('activity-configuration-invalid', 503) }
    try {
      result = await generate(privateSafeContext({ message, category, level, context, history: history.messages.slice(-HISTORY_FOR_MODEL) }, secrets), state, profile, earlierReplies, signal, secrets)
    } catch (error) {
      if (signal?.aborted) throw new ExecutionError('assist-cancelled', 499)
      if (!(error instanceof AssistProviderError)) throw error
      console.warn('[assist] provider', error.reason)
      return finish(withHint('unavailable', language, nextHint), { hint: nextHint, fallback: error.reason.replaceAll('-', '_') })
    }
    const usage = { model: provider.model, input_tokens: result.usage.input, output_tokens: result.usage.output, rejections: result.rejected }
    if (!result.reply) return finish(withHint('withheld', language, nextHint), { ...usage, hint: nextHint, validation_outcome: 'rejected', fallback: 'guardrail' })
    // Second chance to notice debugging before a run, in any language.
    if (needsExecution(result.type, facts)) return finish(say('runFirst', language), { ...usage, request_category: 'debugging', validation_outcome: 'execution_required' })
    return finish(result.reply, { ...usage, request_category: category === 'conceptual' ? result.type : category, blocked_solution_request: event.blocked_solution_request || result.type === 'solution_request', validation_outcome: result.rejected.length ? 'accepted_after_retry' : 'accepted' })
  }

  async function ask(body, userId, authorization, signal) {
    const input = readRequest(body)
    if (pending.has(userId)) throw new ExecutionError('assist-busy', 409)
    pending.add(userId)
    try { limit(`user:${userId}`, settings.perMinute); limit('global', settings.globalPerMinute); return await answer(input, userId, authorization, signal) }
    finally { pending.delete(userId) }
  }
  return { ask, conversation, recordHint }
}
