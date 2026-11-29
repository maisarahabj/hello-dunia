import { ExecutionError } from '../services/executionService.js'

export function createExecutionLimits(config, now = Date.now) {
  const buckets = new Map(); let active = 0
  const consume = (key, max) => {
    const time = now()
    for (const [id, bucket] of buckets) if (bucket.reset <= time) buckets.delete(id)
    const bucket = buckets.get(key) || { count: 0, reset: time + 60000 }
    if (bucket.count >= max || buckets.size > 10000) throw new ExecutionError('execution-rate-limit', 429)
    bucket.count++; buckets.set(key, bucket)
  }
  return {
    // Do not trust caller-controlled X-Forwarded-For headers.
    ip: address => consume(`ip:${address}`, 60),
    acquire(userId) {
      if (active >= config.concurrency) throw new ExecutionError('execution-capacity-limit', 429)
      consume(`user:${userId}`, config.perUser); consume('global', config.global)
      active++
      let released = false
      return () => { if (!released) { active--; released = true } }
    },
  }
}
