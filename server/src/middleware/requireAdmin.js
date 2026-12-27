import { databaseClient } from '../services/learningProgress.js'
import { ExecutionError } from '../services/executionService.js'

// Authentication runs first. Never cache this decision or trust user metadata.
export async function requireAdmin(userId, authorization, config, options = {}) {
  const db = options.roleDb ?? databaseClient(authorization, config, options.fetchImpl)
  const rows = await db(`profiles?user_id=eq.${encodeURIComponent(userId)}&select=user_id,role&limit=1`)
  if (!Array.isArray(rows) || rows.length !== 1 || rows[0].user_id !== userId || rows[0].role !== 'admin') throw new ExecutionError('admin-required', 403)
}
