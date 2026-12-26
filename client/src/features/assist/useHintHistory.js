import { useEffect } from 'react'
import { recordAssistHint } from '../../services/activitySessionService.js'

const recorded = new Set()

/** Tells Dunia Assist which hints were opened, so its help builds on them. */
export function useHintHistory(userId, activityId, hint) {
  const hintId = hint?.hintId
  useEffect(() => {
    const key = `${userId}:${activityId}:${hintId}`
    if (!hintId || recorded.has(key)) return
    recorded.add(key)
    // Hints must keep working when the assistant does not.
    recordAssistHint(activityId, hintId).catch(() => recorded.delete(key))
  }, [userId, activityId, hintId])
}
