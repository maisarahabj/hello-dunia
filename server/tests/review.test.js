import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createReviewService } from '../src/review/reviewService.js'
import { executionConfig } from '../src/config/executionConfig.js'
import { createApp } from '../src/app.js'
import { createHmac } from 'node:crypto'
const user = '11111111-1111-4111-8111-111111111111', secret = 'local-test-shared-secret-32-characters-long'
const config = executionConfig({ DUNIA_ASSIST_PROVIDER: 'mock', GOOGLE_FORMS_SCRIPT_URL: 'https://script.google.com/macros/s/test/exec', GOOGLE_FORMS_SHARED_SECRET: secret })
const form = { formId: config.review.formId, title: 'Test questionnaire', description: 'Mock only', acceptsResponses: true, schemaVersion: 'a'.repeat(64), issues: [], sections: [{ id: 'intro', title: '', description: '', items: [{ id: '1', type: 'choice', title: 'Test question', description: '', required: true, options: ['Good','N/A'] }] }] }
const body = () => ({ formId: form.formId, schemaVersion: form.schemaVersion, submissionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', answers: [{ itemId: '1', value: 'Good' }] })
function fixture(options = {}) {
  const state = { saved: false, accepted: false, calls: [], ...options }
  const service = createReviewService(config, {
    profileDb: async () => [{ user_id: user, role: state.role || 'learner', feedback_submitted: state.saved }],
    saveFlag: async id => { assert.equal(id, user); if (state.saveFailure) throw new Error('offline'); state.saved = true },
    scriptCall: async (action, payload) => {
      state.calls.push({ action, payload })
      if (state.offline) throw new Error('network failure')
      if (action === 'form') return { ok: true, form: state.form || form }
      if (action === 'receipt') return { ok: true, accepted: state.accepted, ...(state.accepted ? { receiptId: 'google-receipt' } : {}) }
      state.accepted = true; return { ok: true, accepted: true, receiptId: 'google-receipt' }
    },
  })
  return { service, state }
}
test('profile completion is server-owned, learner-only and independent of Google availability', async () => {
  const { service, state } = fixture({ offline: true })
  assert.deepEqual(await service.status(user, 'Bearer token'), { feedbackSubmitted: false, available: true })
  state.role = 'admin'
  await assert.rejects(service.form(user, 'Bearer token'), { code: 'review-learner-required' })
  assert.equal(state.calls.length, 0)
})
test('fresh questionnaire is loaded on every opening, edits change its version and no answers are hardcoded', async () => {
  const { service, state } = fixture()
  assert.equal((await service.form(user, 'Bearer token')).form.title, 'Test questionnaire')
  state.form = { ...form, title: 'Changed at Google', schemaVersion: 'b'.repeat(64) }
  assert.equal((await service.form(user, 'Bearer token')).form.title, 'Changed at Google')
  assert.equal(state.calls.filter(call => call.action === 'form').length, 2)
})
test('server rejects schema mismatches, unknown IDs, missing required answers, closed forms and unsupported settings before submitting', async () => {
  for (const [change, expected] of [
    [value => { value.schemaVersion = 'b'.repeat(64) }, 'review-schema-changed'],
    [value => { value.answers = [] }, 'review-invalid-answers'],
    [value => { value.answers[0].itemId = '99' }, 'review-invalid-answers'],
    [value => { value.answers[0].value = 'Unknown' }, 'review-invalid-answers'],
    [value => { value.email = 'should-not-be-sent@example.invalid' }, 'review-invalid-answers'],
  ]) {
    const { service, state } = fixture(), value = body(); change(value)
    await assert.rejects(service.submit(user, 'Bearer token', value), { code: expected })
    assert.equal(state.saved, false); assert.ok(!state.calls.some(call => call.action === 'submit'))
  }
  for (const [schema, code] of [[{ ...form, acceptsResponses: false }, 'review-form-closed'], [{ ...form, issues: ['Unsupported branching'] }, 'review-unsupported-form']]) {
    const { service } = fixture({ form: schema }); await assert.rejects(service.submit(user, 'Bearer token', body()), { code })
  }
})
test('only confirmed Google acceptance saves the flag; retries recover the same receipt without a second response', async () => {
  const { service, state } = fixture({ saveFailure: true })
  assert.deepEqual(await service.submit(user, 'Bearer token', body()), { accepted: true, feedbackSubmitted: false, syncPending: true })
  assert.equal(state.saved, false)
  state.saveFailure = false
  assert.deepEqual(await service.submit(user, 'Bearer token', body()), { accepted: true, feedbackSubmitted: true })
  assert.equal(state.calls.filter(call => call.action === 'submit').length, 1)
  const payload = state.calls.find(call => call.action === 'submit').payload
  assert.ok(!JSON.stringify(payload).includes(user)); assert.ok(!JSON.stringify(payload).includes('Bearer'))
  assert.equal(payload.submissionId.length, 64)
})
test('submission rate limits remain separate from activity execution limits', async () => {
  const { service } = fixture({ saved: true })
  for (let index = 0; index < 4; index++) await service.submit(user, 'Bearer token', body())
  await assert.rejects(service.submit(user, 'Bearer token', body()), { code: 'review-rate-limit' })
})
test('signed bridge calls contain no learner identity and never forward secrets to arbitrary redirects', async () => {
  const requests = []
  const service = createReviewService(config, {
    profileDb: async () => [{ user_id: user, role: 'learner', feedback_submitted: false }],
    fetchImpl: async (url, init) => { requests.push({ url, init }); return new Response('', { status: 302, headers: { location: 'https://evil.example/steal' } }) },
  })
  await assert.rejects(service.form(user, 'Bearer private-token'), { code: 'review-unavailable' })
  assert.equal(requests.length, 1)
  const message = JSON.parse(requests[0].init.body), { signature, ...unsigned } = message
  assert.equal(signature, createHmac('sha256', secret).update(JSON.stringify(unsigned)).digest('hex'))
  assert.ok(!requests[0].init.body.includes(user)); assert.ok(!requests[0].init.body.includes(secret)); assert.ok(!requests[0].init.body.includes('private-token'))
})
test('review routes require authentication, enforce CORS and reject non-JSON submission bodies', async t => {
  const service = fixture().service
  const server = createApp(config, { review: service, authenticate: async req => { if (!req.headers.authorization) { const { ExecutionError } = await import('../src/services/executionService.js'); throw new ExecutionError('sign-in-required', 401) } return user } })
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close())
  const base = `http://127.0.0.1:${server.address().port}`
  assert.equal((await fetch(`${base}/api/review/form`)).status, 401)
  assert.equal((await fetch(`${base}/api/review/status`, { headers: { authorization: 'Bearer test' } })).status, 200)
  assert.equal((await fetch(`${base}/api/review/submit`, { method: 'POST', headers: { authorization: 'Bearer test', 'Content-Type': 'text/plain' }, body: '{}' })).status, 415)
  assert.equal((await fetch(`${base}/api/review/status`, { headers: { authorization: 'Bearer test', origin: 'https://evil.example' } })).status, 403)
})

test('status still identifies a learner before the form is connected, without offering a reminder', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const service = createReviewService({ review: {} }, { profileDb: async () => [{ user_id: id, role: 'learner', feedback_submitted: false }] })
  assert.deepEqual(await service.status(id, 'Bearer token'), { feedbackSubmitted: false, available: false })
  await assert.rejects(service.form(id, 'Bearer token'), { code: 'review-not-configured' })
})
