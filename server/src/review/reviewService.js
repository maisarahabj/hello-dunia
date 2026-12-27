import { createHmac, randomUUID } from 'node:crypto'
import { databaseClient } from '../services/learningProgress.js'
import { boundedJson, ExecutionError } from '../services/executionService.js'
import { REVIEW_TYPES, validateReview } from '../../../shared/reviewContract.mjs'

const fail = (code, status = 503) => { throw new ExecutionError(code, status) }
export function assertReviewSchema(form, formId) {
  if (!form || form.formId !== formId || typeof form.title !== 'string' || typeof form.description !== 'string' || typeof form.acceptsResponses !== 'boolean' || !/^[a-f0-9]{64}$/.test(form.schemaVersion) || !Array.isArray(form.issues) || !form.issues.every(x => typeof x === 'string') || !Array.isArray(form.sections) || !form.sections.length || form.sections.length > 100) fail('review-invalid-schema')
  const ids = new Set(), sections = new Set(); let count = 0
  for (const section of form.sections) {
    if (!section || typeof section.id !== 'string' || sections.has(section.id) || typeof section.title !== 'string' || typeof section.description !== 'string' || !Array.isArray(section.items)) fail('review-invalid-schema')
    sections.add(section.id)
    for (const item of section.items) {
      if (++count > 500 || !item || !/^\d+$/.test(item.id) || ids.has(item.id) || ![...REVIEW_TYPES, 'heading', 'unsupported'].includes(item.type) || typeof item.title !== 'string' || typeof item.description !== 'string' || typeof item.required !== 'boolean') fail('review-invalid-schema')
      ids.add(item.id)
      if (['choice','checkbox','dropdown'].includes(item.type) && (!Array.isArray(item.options) || !item.options.length || item.options.length > 100 || !item.options.every(option => typeof option === 'string') || new Set(item.options).size !== item.options.length)) fail('review-invalid-schema')
      if (item.type === 'scale' && (!Number.isInteger(item.lower) || !Number.isInteger(item.upper) || item.lower < 0 || item.upper > 10 || item.lower >= item.upper)) fail('review-invalid-schema')
      if (item.type === 'unsupported' && !form.issues.length) fail('review-invalid-schema')
    }
  }
  return form
}
export function createReviewService(config, { fetchImpl = fetch, profileDb, saveFlag, scriptCall, now = Date.now } = {}) {
  const settings = config.review || {}, rates = new Map()
  function limit(userId, action) {
    const minute = Math.floor(now() / 60000)
    for (const [key, entry] of rates) if (entry.minute !== minute) rates.delete(key)
    for (const [key, max] of [[`${userId}:${action}`, action === 'submit' ? 4 : 30], ['global', 180]]) {
      if (rates.size > 5000) fail('review-busy', 429)
      const entry = rates.get(key) || { minute, count: 0 }
      if (entry.count >= max) fail('review-rate-limit', 429)
      rates.set(key, { minute, count: entry.count + 1 })
    }
  }
  async function profile(userId, authorization, action) {
    limit(userId, action)
    const db = profileDb || databaseClient(authorization, config, fetchImpl)
    const rows = await db(`profiles?user_id=eq.${encodeURIComponent(userId)}&select=user_id,role,feedback_submitted&limit=1`)
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0].user_id !== userId || rows[0].role !== 'learner') fail('review-learner-required', 403)
    if (typeof rows[0].feedback_submitted !== 'boolean') fail('review-profile-not-configured')
    return rows[0]
  }
  function configured() { return Boolean(settings.scriptUrl && settings.formId && typeof settings.secret === 'string' && settings.secret.length >= 32) }
  function ready() { if (!configured()) fail('review-not-configured') }
  function receiptId(userId) { return createHmac('sha256', settings.secret).update(`review:${settings.formId}:${userId}`).digest('hex') }
  async function script(action, payload) {
    ready()
    if (scriptCall) return scriptCall(action, payload)
    const message = { timestamp: now(), nonce: randomUUID(), action, payload: { formId: settings.formId, ...payload } }
    const signature = createHmac('sha256', settings.secret).update(JSON.stringify(message)).digest('hex')
    let response
    try {
      response = await fetchImpl(settings.scriptUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...message, signature }), signal: AbortSignal.timeout(25000), redirect: 'manual' })
      // ContentService redirects its JSON to Google's content host. Never resend
      // the signed request or credentials to an arbitrary redirect destination.
      for (let i = 0; response.status >= 300 && response.status < 400 && i < 3; i++) {
        const next = new URL(response.headers.get('location'), settings.scriptUrl)
        if (next.protocol !== 'https:' || next.hostname !== 'script.googleusercontent.com') fail('review-unavailable')
        await response.body?.cancel()
        response = await fetchImpl(next.href, { signal: AbortSignal.timeout(25000), redirect: 'manual' })
      }
      if (!response.ok) fail('review-unavailable')
      const data = await boundedJson(response, 262144)
      if (!data || typeof data.ok !== 'boolean') fail('review-unavailable')
      if (!data.ok) {
        const codes = { 'form-closed': ['review-form-closed', 409], 'schema-changed': ['review-schema-changed', 409], 'unsupported-form': ['review-unsupported-form', 422], 'invalid-answers': ['review-invalid-answers', 422], 'submission-pending': ['review-submission-pending', 409] }
        fail(...(codes[data.error] || ['review-unavailable', 503]))
      }
      return data
    } catch (error) { if (error instanceof ExecutionError) throw error; fail('review-unavailable') }
  }
  async function mark(userId) {
    if (saveFlag) return saveFlag(userId)
    const key = config.supabaseAdminKey
    if (!key) fail('review-profile-save-failed')
    let response
    try {
      response = await fetchImpl(`${config.supabaseUrl.replace(/\/+$/, '')}/rest/v1/profiles?user_id=eq.${encodeURIComponent(userId)}&role=eq.learner&select=user_id,feedback_submitted`, {
        method: 'PATCH', headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ feedback_submitted: true }), signal: AbortSignal.timeout(10000), redirect: 'error',
      })
      if (!response.ok) fail('review-profile-save-failed')
      const rows = await boundedJson(response, 4096)
      if (!Array.isArray(rows) || rows.length !== 1 || rows[0].user_id !== userId || rows[0].feedback_submitted !== true) fail('review-profile-save-failed')
    } catch { fail('review-profile-save-failed') }
  }
  async function finish(userId, receipt) {
    if (receipt.accepted !== true || typeof receipt.receiptId !== 'string') fail('review-unavailable')
    try { await mark(userId); return { accepted: true, feedbackSubmitted: true } }
    catch { return { accepted: true, feedbackSubmitted: false, syncPending: true } }
  }
  async function form(userId, authorization) {
    const own = await profile(userId, authorization, 'form')
    if (own.feedback_submitted) return { feedbackSubmitted: true }
    ready()
    const receipt = await script('receipt', { submissionId: receiptId(userId) })
    if (receipt.accepted === true) return finish(userId, receipt)
    const data = await script('form', {})
    return { feedbackSubmitted: false, form: assertReviewSchema(data.form, settings.formId) }
  }
  return {
    // `available` is false until the form is connected, so learners are not reminded about a page that cannot load.
    async status(userId, authorization) { const own = await profile(userId, authorization, 'status'); return { feedbackSubmitted: own.feedback_submitted, available: configured() } },
    form,
    async submit(userId, authorization, body) {
      const own = await profile(userId, authorization, 'submit')
      if (own.feedback_submitted) return { accepted: true, feedbackSubmitted: true }
      if (!body || Object.keys(body).some(key => !['formId','schemaVersion','submissionId','answers'].includes(key)) || body.formId !== settings.formId || !/^[a-f0-9]{64}$/.test(body.schemaVersion) || !/^[a-f0-9-]{36}$/.test(body.submissionId) || !Array.isArray(body.answers) || body.answers.length > 500) fail('review-invalid-answers', 422)
      ready()
      const submissionId = receiptId(userId)
      const existing = await script('receipt', { submissionId })
      if (existing.accepted === true) return finish(userId, existing)
      const data = await script('form', {}), schema = assertReviewSchema(data.form, settings.formId)
      if (schema.schemaVersion !== body.schemaVersion) { const error = new ExecutionError('review-schema-changed', 409); error.form = schema; throw error }
      if (!schema.acceptsResponses) fail('review-form-closed', 409)
      if (schema.issues.length) fail('review-unsupported-form', 422)
      const known = new Set(schema.sections.flatMap(section => section.items.filter(item => item.type !== 'heading').map(item => item.id)))
      const answers = Object.create(null)
      for (const answer of body.answers) {
        if (!answer || Object.keys(answer).some(key => !['itemId','value'].includes(key)) || !known.has(answer.itemId) || Object.hasOwn(answers, answer.itemId)) fail('review-invalid-answers', 422)
        answers[answer.itemId] = answer.value
      }
      if (Object.keys(validateReview(schema, answers)).length) fail('review-invalid-answers', 422)
      const receipt = await script('submit', { submissionId, schemaVersion: body.schemaVersion, answers: body.answers })
      return finish(userId, receipt)
    },
  }
}
