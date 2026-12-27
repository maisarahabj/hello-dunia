import { reviewConfig } from '../review/config.js'
import { assistConfig } from '../assist/assistConfig.js'
import { readEnvironmentFile } from './environment.js'

export function executionConfig(env = process.env) {
  const provider = env.EXECUTION_PROVIDER || 'onlinecompiler'
  if (!['onlinecompiler', 'judge0'].includes(provider)) throw new Error('Unsupported EXECUTION_PROVIDER')
  const integer = (name, fallback, min, max) => {
    const value = Number(env[name] ?? fallback)
    if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}`)
    return value
  }
  const base = env.JUDGE0_API_URL || (provider === 'onlinecompiler' ? 'https://api.onlinecompiler.io/api/judge0' : '')
  const url = new URL(base)
  if (url.username || url.password || url.search || url.hash || !['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid JUDGE0_API_URL')
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('Remote execution requires HTTPS')
  const authHeader = env.JUDGE0_AUTH_HEADER || 'X-Auth-Token'
  if (!['x-auth-token', 'authorization'].includes(authHeader.toLowerCase())) throw new Error('Invalid JUDGE0_AUTH_HEADER')
  // Reuse only the two existing public client settings for local development.
  // Hosted deployments should supply SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
  const clientPublic = readEnvironmentFile(new URL('../../../client/.env.local', import.meta.url))
  return {
    assist: assistConfig(env),
    review: reviewConfig(env),
    // Population reads are available only after a fresh profiles.role admin check.
    supabaseAdminKey: env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '',
    adminAnalytics: {
      excludedUserIds: (env.ADMIN_ANALYTICS_EXCLUDED_USER_IDS || '').split(',').map(value => value.trim()).filter(Boolean),
      inactiveDays: integer('ADMIN_ANALYTICS_INACTIVE_DAYS', 7, 1, 365),
      compilationStreak: integer('ADMIN_ANALYTICS_COMPILATION_STREAK', 3, 2, 100),
      runtimeStreak: integer('ADMIN_ANALYTICS_RUNTIME_STREAK', 3, 2, 100),
      unvalidatedStreak: integer('ADMIN_ANALYTICS_UNVALIDATED_STREAK', 5, 2, 100),
    },
    progressSecret: env.PROGRESS_PROOF_SECRET || '',
    provider, baseUrl: base.replace(/\/+$/, ''), apiKey: env.JUDGE0_API_KEY || '', authHeader,
    languageId: integer('JUDGE0_JAVA_LANGUAGE_ID', 91, 1, 10000),
    runSeconds: integer('EXECUTION_TIME_LIMIT_SECONDS', 5, 1, 15),
    deadlineMs: integer('EXECUTION_REQUEST_TIMEOUT_MS', 35000, 1000, 60000),
    sourceBytes: integer('EXECUTION_MAX_SOURCE_BYTES', 16384, 1, 64000),
    stdinBytes: integer('EXECUTION_MAX_STDIN_BYTES', 4096, 0, 16384),
    bodyBytes: 131072, responseBytes: 524288, outputBytes: 65536,
    perUser: integer('EXECUTION_USER_REQUESTS_PER_MINUTE', 6, 1, 60),
    global: integer('EXECUTION_GLOBAL_REQUESTS_PER_MINUTE', 40, 1, 60),
    concurrency: integer('EXECUTION_MAX_CONCURRENT', 2, 1, 4),
    // Vite uses 5174 when another development session already occupies 5173.
    // Keep a narrow local allowlist; deployments override it explicitly.
    origins: (env.EXECUTION_ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174').split(',').map(value => value.trim()),
    supabaseUrl: env.SUPABASE_URL || clientPublic.VITE_SUPABASE_URL || '',
    supabaseKey: env.SUPABASE_PUBLISHABLE_KEY || clientPublic.VITE_SUPABASE_PUBLISHABLE_KEY || clientPublic.VITE_SUPABASE_ANON_KEY || '',
  }
}
