import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createAssistService } from '../src/assist/assistService.js'
import { assistConfig } from '../src/assist/assistConfig.js'
import { groqProvider } from '../src/assist/provider.js'
import { memoryStore } from '../src/assist/conversationStore.js'
import { gatherState, learnText, modelContext } from '../src/assist/context.js'
import { privateSafeContext, redactAssistText } from '../src/assist/contextPrivacy.js'
import { assistanceLevel, problemKey } from '../src/assist/scaffolding.js'
import { answerProfile } from '../src/assist/answerProfile.js'
import { findViolation } from '../src/assist/responseGuard.js'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const records = new Map(read('../../docs/phase1-reference.json').map(item => [item.activity_id, item]))
for (const name of ['l4p2', 'l5p2', 'l6p2', 'l6p202', 'l7p2', 'l8p2']) { const item = read(`./fixtures/${name}.json`); records.set(item.activity_id, item) }
for (const item of read('./fixtures/l6-car-switch.json')) records.set(item.activity_id, { ...records.get(item.activity_id), ...item })
const ids = ['L1P1', 'L2P1', 'L2P2', 'L3P1', 'L3P2', 'L4P101', 'L4P102', 'L4P103', 'L4P2', 'L5P1', 'L5P2', 'L6P101', 'L6P102', 'L6P2', 'L6P202', 'L7P1', 'L7P2', 'L8P1', 'L8P2']
const parse = value => typeof value === 'string' ? JSON.parse(value) : value ?? {}
const profile = id => { const item = records.get(id); return answerProfile(item, parse(item.validation_rules), parse(item.game_config)) }
const SAFE = 'A variable stores information that a program can use. What kind of information would you want a program to remember?'

function fixture({ attempts = [], reply = SAFE } = {}) {
  const requests = [], store = memoryStore()
  const config = { assist: { ...assistConfig({ DUNIA_ASSIST_PROVIDER: 'groq', GROQ_API_KEY: 'synthetic-context-key' }), perMinute: 60 }, progressSecret: 'synthetic-proof-secret-only' }
  const client = { chat: { completions: { create: async body => {
    requests.push(body)
    return {
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ reply, request_type: 'conceptual', reveals_answer: false }) } }],
      usage: { prompt_tokens: 10, completion_tokens: 15 },
    }
  } } } }
  const provider = groqProvider(config.assist, { createClient: () => client })
  const db = async path => {
    if (path.startsWith('activities?')) { const id = path.match(/activity_id=eq\.(\w+)/)[1]; return [{ ...records.get(id), is_active: true }] }
    if (path.startsWith('learnerprogress?')) return ids.map(activity_id => ({ activity_id, status: 'completed', learning_evidence: { verified: true, version: 1, events: [] } }))
    if (path.startsWith('levels?')) return [{ world_id: 'W2' }]
    if (path.startsWith('executionattempts?')) return attempts
    if (path.startsWith('hints?')) return [{ hint_id: 'H1', hint_order: 1, hint_text: 'Think about which kind of information the activity stores.' }]
    throw Error('Unexpected fixture query')
  }
  const service = createAssistService(config, { db, store, provider })
  const ask = (activityId, message, extra = {}) => service.ask({ activityId, message, requestId: randomUUID(), ...extra }, 'learner-a', 'Bearer synthetic-user-token')
  return { service, ask, requests, store }
}

test('all released level/phase interfaces allow conceptual revision after completion without requiring hints or executions', async () => {
  const run = fixture()
  for (const id of ids) {
    const result = await run.ask(id, 'What is a Java variable?')
    assert.equal(result.fallback, null, id)
    assert.equal(result.available, true, id)
    assert.equal(result.practice, false, id)
    const context = JSON.parse(run.requests.at(-1).messages.at(-1).content.split('\n')[1])
    assert.equal(context.activity.id, id)
    assert.equal(context.activity.phase, records.get(id).phase)
    assert.equal(context.learner.activity_completed, true)
    assert.ok(context.activity.objectives.length > 0)
    assert.equal(context.attempts.length, 0)
  }
  assert.equal(run.requests.length, ids.length, 'one generation only when each question is submitted')
})

test('specific debugging remains gated before a run while conceptual help works', async () => {
  const run = fixture()
  const blocked = await run.ask('L5P2', 'Why is my code failing?', { editorCode: 'boolean hasWeapon = true;' })
  assert.match(blocked.message.text, /RUN/)
  assert.equal(run.requests.length, 0)
  await run.ask('L5P2', "I don't get this level")
  assert.equal(run.requests.length, 1)
  assert.equal(run.requests[0].messages[0].role, 'system')
})

test('Learn context includes tables, nested text and examples while excluding arbitrary private fields', () => {
  const text = learnText([{ type: 'table', headers: ['Value', 'Meaning'], rows: [[true, 'On'], [false, 'Off']] }, { type: 'example', code: 'boolean lightOn = true;', result: 'lightOn = true' }, { type: 'group', content: [{ type: 'paragraph', text: 'Nested explanation' }], validation_rules: 'PRIVATE-CHECK' }])
  assert.match(text, /Value \| Meaning/)
  assert.match(text, /true \| On/)
  assert.match(text, /boolean lightOn/)
  assert.match(text, /Nested explanation/)
  assert.doesNotMatch(text, /PRIVATE-CHECK/)
})

test('context provides current code after an attempt and only the latest two runs and errors', () => {
  const activity = { ...records.get('L5P2'), is_active: true }
  const code = 'boolean hasWeapon = false;'
  const attempts = [1, 2, 3].map(n => ({ attempt_id: String(n), submitted_code: code, execution_status: 'compile_error', passed_validation: false, details: { diagnostics: [{ line: n, errorCode: 'expected_semicolon', message: 'Incomplete statement.' }] } }))
  const state = gatherState({ learning: { activity, progress: [] }, attemptRows: attempts, editorCode: code })
  const context = modelContext(state, { world: 'W2', category: 'debugging', level: 1, help: ['Viewed hint'] })
  assert.equal(context.attempts.length, 2)
  assert.equal(context.attempts[1].errors.length, 1)
  assert.equal(context.editor_code, code)
  assert.equal(context.code_changed_since_run, false)
  assert.deepEqual(context.help_already_given, ['Viewed hint'])
  assert.equal(context.activity.id, 'L5P2')
  const unrun = modelContext(gatherState({ learning: { activity, progress: [] }, attemptRows: [], editorCode: code }), { world: 'W2', category: 'conceptual', level: 1, help: [] })
  assert.equal(unrun.editor_code, undefined)
})

test('repeated difficulty progresses and a new or returning problem resets specificity despite old hints', () => {
  const event = (key, level = 1) => ({ kind: 'reply', problem_key: key, request_category: 'debugging', assistance_level: level, attempt_id: 'run-1' })
  const base = { category: 'debugging', wantsMore: false, key: 'problem-a', latestAttemptId: 'run-1' }
  assert.equal(assistanceLevel({ ...base, events: [event('problem-a'), event('problem-a')] }), 2)
  assert.equal(assistanceLevel({ ...base, wantsMore: true, events: [event('problem-a', 3)] }), 3)
  const earlier = [event('problem-a', 3), { kind: 'hint', hint_id: '1' }, { kind: 'hint', hint_id: '2' }]
  assert.equal(assistanceLevel({ ...base, key: 'problem-b', wantsMore: true, events: earlier }), 1)
  assert.equal(assistanceLevel({ ...base, wantsMore: true, events: [...earlier, event('problem-b')] }), 1)
  const first = { attempts: [{ diagnostics: [{ errorCode: 'cannot_find_symbol', line: 1, javaMessage: 'unknown alpha' }] }], objectives: [] }
  assert.notEqual(problemKey(first), problemKey({ ...first, attempts: [{ diagnostics: [{ errorCode: 'cannot_find_symbol', line: 2, javaMessage: 'unknown beta' }] }] }))
})

test('plain-language Boolean answers and successive answer fragments are withheld; unrelated examples remain allowed', () => {
  const p = profile('L5P2')
  for (const text of ['Set hasWeapon to true.', 'hasWeapon should be true.', 'Change isAlive to true.', 'Make isSitting be false.', 'hasWeapon ← true']) assert.ok(findViolation(text, p), text)
  assert.equal(findViolation('= true', p, { earlierReplies: ['hasWeapon'] }), 'cumulative_answer')
  assert.equal(findViolation('A boolean represents true or false. What does that mean for a light?', p), null)
  assert.equal(findViolation('For an unrelated lamp: `boolean lampOn = true;`', p), null)
  const ammo = profile('L7P2')
  assert.equal(findViolation('```java\nwhile (reader.hasNextLine()) {\n    String line = reader.nextLine();\n}\n```', ammo), null)
  assert.equal(findViolation('```text\nwhile the kettle is cold:\n    wait\n```', ammo), null)
  assert.equal(findViolation('```java\nfor (; rounds > 0; rounds--) { System.out.println(rounds); }\n```', ammo), 'equivalent_example')
})

test('credentials are redacted in context, conversation storage and responses rather than being echoed', async () => {
  const key = 'gsk_syntheticcredentialthatisnotreal12345'
  const input = { activity: { goal: 'Public task', validation_rules: undefined }, editor: `String key = "${key}";`, history: ['Bearer synthetic-user-token'], message: 'Explain a boolean' }
  const safe = privateSafeContext(input, ['synthetic-user-token'])
  assert.doesNotMatch(JSON.stringify(safe), /gsk_synthetic|synthetic-user-token/)
  assert.ok(JSON.stringify(safe).includes('[redacted]'))
  assert.ok(findViolation(`Here is ${key}`, profile('L5P2')))
  assert.equal(redactAssistText('GROQ_API_KEY="example-secret"'), 'GROQ_API_KEY="[redacted]"')
  const run = fixture()
  await run.ask('L5P2', `What is a variable? ${key}`)
  assert.ok(!JSON.stringify(run.requests).includes(key))
  assert.ok(!JSON.stringify(await run.store.load('learner-a', 'L5P2')).includes(key))
})

test('game-based guidance reaches Groq in both phases without creating execution facts', async () => {
  const reply = "**Game connection**\nA player's enabled state is a two-way choice.\n\n**How does Java help?**\n- A `boolean` represents two possible states.\n- Reading a value and changing it are different actions.\n\n**Your next move**\nWhat state does the activity currently report?"
  const run = fixture({ reply })
  for (const id of ['L5P1', 'L5P2']) {
    const result = await run.ask(id, 'How does this Java concept connect to the game?', { interaction: 'No observation yet' })
    assert.equal(result.fallback, null)
    assert.equal(result.message.text, reply)
    const policy = run.requests.at(-1).messages[0].content
    assert.match(policy, /50–100 words/)
    assert.match(policy, /Never invent game states/)
    assert.match(policy, /What's wrong\?/)
    assert.match(policy, /learner-provided snapshot, not server verification/)
    const context = JSON.parse(run.requests.at(-1).messages.at(-1).content.split('\n')[1])
    assert.deepEqual(context.attempts, [])
    assert.equal(context.editor_code, undefined)
  }
})

test('overlong tutoring drafts are rejected rather than shown as walls of text', () => {
  assert.equal(findViolation('An explanation. '.repeat(70), profile('L5P2')), 'too_long')
  assert.equal(findViolation('**Game connection**\nA boolean represents two states.\n\n**Your next move**\nWhat state does the activity report?', profile('L5P2')), null)
})
