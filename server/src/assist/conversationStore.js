import { createHmac } from 'node:crypto'
import { databaseClient } from '../services/learningProgress.js'

const EVENT_FIELDS = 'kind,request_category,assistance_level,problem_key,attempt_id,hint_id,fallback,model,validation_outcome,created_at'
const HISTORY = 40

// Session-only storage for tests and for databases without the assist tables.
export function memoryStore() {
  const data = new Map()
  const at = (user, activity) => { const key = `${user}:${activity}`; if (!data.has(key)) data.set(key, { messages: [], events: [] }); return data.get(key) }
  return {
    persistent: false,
    async load(user, activity) { const { messages, events } = at(user, activity); return { messages: messages.slice(-HISTORY), events: events.slice(-HISTORY) } },
    async usage(user, since) { return [...data].filter(([key]) => key.startsWith(`${user}:`)).flatMap(([, value]) => value.events).filter(event => event.kind === 'reply' && event.model && Date.parse(event.created_at) >= since).length },
    async save(user, activity, { learner, assistant, event }) {
      const entry = at(user, activity); const created_at = new Date().toISOString()
      if (event.kind === 'hint' && entry.events.some(item => item.hint_id === event.hint_id)) return
      if (learner) entry.messages.push({ role: 'learner', content: learner, created_at }, { role: 'assistant', content: assistant, created_at })
      entry.events.push({ ...event, created_at })
      entry.messages.splice(0, entry.messages.length - 200); entry.events.splice(0, entry.events.length - 200)
    },
  }
}

// Learners can read their own rows. Only this server can write, using a signed
// request, so nobody can forge assistant messages or erase assistance history.
export function databaseStore(config, authorization, options = {}) {
  const db = options.db || databaseClient(authorization, config, options.fetchImpl)
  const own = (user, activity) => `user_id=eq.${encodeURIComponent(user)}&activity_id=eq.${encodeURIComponent(activity)}`
  return {
    persistent: true,
    async load(user, activity) {
      const [messages, events] = await Promise.all([
        db(`assistmessages?${own(user, activity)}&select=role,content,created_at&order=message_no.desc&limit=${HISTORY}`),
        db(`assistevents?${own(user, activity)}&select=${EVENT_FIELDS}&order=event_no.desc&limit=${HISTORY}`),
      ])
      return { messages: messages.reverse(), events: events.reverse() }
    },
    async usage(user, since) { return (await db(`assistevents?user_id=eq.${encodeURIComponent(user)}&kind=eq.reply&model=not.is.null&created_at=gte.${encodeURIComponent(new Date(since).toISOString())}&select=event_no&limit=1000`)).length },
    async save(user, activity, { requestId, learner, assistant, event }) {
      const proof = JSON.stringify({ userId: user, activityId: activity, requestId, expiresAt: Date.now() + 120000, ...(learner ? { learner, assistant } : {}), event })
      // The prefix keeps these signatures from being valid for saving progress.
      await db('rpc/save_assist_turn', { proof, signature: createHmac('sha256', config.progressSecret).update(`assist:${proof}`).digest('hex') })
    },
  }
}

// PostgREST codes for a table or function that does not exist.
const MISSING = new Set(['PGRST205', 'PGRST202', '42P01'])
let warned = false
export function resilientStore(config, authorization, fallback, options) {
  const primary = databaseStore(config, authorization, options)
  const attempt = name => async (...args) => {
    if (fallback.active) return fallback.store[name](...args)
    try { return await primary[name](...args) }
    catch (error) {
      if (!MISSING.has(error.databaseCode)) throw error
      fallback.active = true
      if (!warned) { warned = true; console.warn('[assist] The Dunia Assist tables are missing. Conversations last until this server restarts.') }
      return fallback.store[name](...args)
    }
  }
  return { load: attempt('load'), usage: attempt('usage'), save: attempt('save') }
}
