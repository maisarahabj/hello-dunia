/** Map learner progress; scores become numbers and timestamps remain ISO strings. */
export function mapProgress(row) {
  return {
    progressId: row.progress_id,
    userId: row.user_id,
    activityId: row.activity_id,
    status: row.status,
    attemptsCount: row.attempts_count,
    bestScore: row.best_score == null ? null : Number(row.best_score),
    lastAccessedAt: row.last_accessed_at ?? null,
    completedAt: row.completed_at ?? null,
  }
}
