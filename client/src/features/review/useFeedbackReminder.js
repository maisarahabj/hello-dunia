import { useEffect, useState } from 'react'
import { getReviewStatus } from './reviewService.js'
import { readDraft, reminderWindow, storeDraft } from './reminderClock.js'
export function useFeedbackReminder(userId, enabled) {
  const [state, setState] = useState({ userId: null, pending: false, visible: false, eligible: false })
  useEffect(() => {
    if (!userId || !enabled) return
    let alive = true, timer, controller
    const key = `dunia:feedback-clock:${userId}`
    const cached = readDraft(key)
    const start = Number.isFinite(cached) && cached <= Date.now() ? cached : Date.now()
    storeDraft(key, start)
    let pending = false, eligible = false
    const tick = () => {
      const clock = reminderWindow(start, Date.now())
      if (alive) setState({ userId, pending, eligible, visible: pending && clock.visible })
      clearTimeout(timer); timer = setTimeout(tick, Math.max(50, clock.next))
    }
    const refresh = async () => {
      controller?.abort(); controller = new AbortController()
      try {
        const result = await getReviewStatus(controller.signal)
        if (alive) { eligible = true; pending = result.feedbackSubmitted === false && result.available === true; tick() }
      } catch { if (alive) { eligible = false; pending = false; tick() } }
    }
    const completed = () => { pending = false; tick() }
    const interval = setInterval(refresh, 6 * 60 * 1000)
    window.addEventListener('focus', refresh)
    window.addEventListener('dunia-feedback-submitted', completed)
    refresh()
    return () => { alive = false; clearTimeout(timer); clearInterval(interval); controller?.abort(); window.removeEventListener('focus', refresh); window.removeEventListener('dunia-feedback-submitted', completed) }
  }, [userId, enabled])
  return { eligible: enabled && state.userId === userId && state.eligible, visible: enabled && state.userId === userId && state.pending && state.visible }
}
