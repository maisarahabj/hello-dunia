// Verified against OpenAI's price list in December 2026; override per environment.
const DEFAULT_MODEL = 'gpt-5.6-luna'
const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-20b'
export const GROQ_DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1'

function groqBaseURL(value = GROQ_DEFAULT_BASE_URL) {
  let url
  try { url = new URL(value) } catch { throw new Error('Invalid GROQ_BASE_URL') }
  if (url.username || url.password || url.search || url.hash || !['https:', 'http:'].includes(url.protocol) ||
      (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) throw new Error('Invalid GROQ_BASE_URL')
  return url.href.replace(/\/+$/, '')
}

export function assistConfig(env = process.env) {
  const integer = (name, fallback, min, max) => {
    const value = Number(env[name] === undefined || env[name] === '' ? fallback : env[name])
    if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}`)
    return value
  }
  const provider = env.DUNIA_ASSIST_PROVIDER || 'openai'
  if (!['openai', 'groq', 'mock'].includes(provider)) throw new Error('Invalid DUNIA_ASSIST_PROVIDER')
  return {
    enabled: env.DUNIA_ASSIST_ENABLED !== 'false',
    provider,
    apiKey: provider === 'groq' ? (env.GROQ_API_KEY || '').trim() : env.OPENAI_API_KEY || env.DUNIA_ASSIST_API_KEY || '',
    model: provider === 'groq' ? env.GROQ_MODEL?.trim() || GROQ_DEFAULT_MODEL : env.DUNIA_ASSIST_MODEL || DEFAULT_MODEL,
    ...(provider === 'groq' ? { baseURL: groqBaseURL(env.GROQ_BASE_URL?.trim() || GROQ_DEFAULT_BASE_URL) } : {}),
    reasoningEffort: env.DUNIA_ASSIST_REASONING_EFFORT || '',
    maxOutputTokens: integer('DUNIA_ASSIST_MAX_OUTPUT_TOKENS', 1500, 200, 8000),
    timeoutMs: integer('DUNIA_ASSIST_TIMEOUT_MS', 20000, 1000, 60000),
    perMinute: integer('DUNIA_ASSIST_REQUESTS_PER_MINUTE', 6, 1, 60),
    globalPerMinute: integer('DUNIA_ASSIST_GLOBAL_REQUESTS_PER_MINUTE', 60, 1, 600),
    perDay: integer('DUNIA_ASSIST_DAILY_LIMIT', 60, 1, 1000),
    regenerations: integer('DUNIA_ASSIST_MAX_REGENERATIONS', 1, 0, 3),
  }
}
