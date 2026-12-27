// This module runs only on the server. Known runtime credentials are passed
// separately, never as part of the context or messages sent to an AI provider.
const CREDENTIAL = /\b(?:gsk_[A-Za-z0-9_-]{16,}|sk-(?:proj-)?[A-Za-z0-9_-]{16,}|sb_secret_[A-Za-z0-9_-]{16,})\b/g
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi
const JWT = /\beyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g
const ENV_SECRET = /\b((?:GROQ_API_KEY|OPENAI_API_KEY|DUNIA_ASSIST_API_KEY|JUDGE0_API_KEY|PROGRESS_PROOF_SECRET|SUPABASE_SERVICE_ROLE_KEY)\s*["']?\s*[:=]\s*["']?)[^\s"';,}]+/gi

export function redactAssistText(text, secrets = []) {
  if (typeof text !== 'string') return text
  let clean = text
  for (const secret of secrets) if (typeof secret === 'string' && secret.length >= 8) clean = clean.replaceAll(secret, '[redacted]')
  return clean.replace(CREDENTIAL, '[redacted]').replace(BEARER, 'Bearer [redacted]').replace(JWT, '[redacted]').replace(ENV_SECRET, '$1[redacted]')
}

export function privateSafeContext(value, secrets = []) {
  if (typeof value === 'string') return redactAssistText(value, secrets)
  if (Array.isArray(value)) return value.map(item => privateSafeContext(item, secrets))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, privateSafeContext(item, secrets)]))
  return value
}
