export const REMINDER_INTERVAL = 6 * 60 * 1000
export const REMINDER_DURATION = 15 * 1000
export function reminderWindow(start, now) {
  const elapsed = Math.max(0, now - start)
  const phase = elapsed % REMINDER_INTERVAL
  return { visible: elapsed >= REMINDER_INTERVAL && phase < REMINDER_DURATION, next: elapsed < REMINDER_INTERVAL ? REMINDER_INTERVAL - elapsed : phase < REMINDER_DURATION ? REMINDER_DURATION - phase : REMINDER_INTERVAL - phase }
}
export function readDraft(key) { try { return JSON.parse(sessionStorage.getItem(key) || 'null') } catch { return null } }
export function storeDraft(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)) } catch { /* Full or private storage: keep answers in React memory. */ } }
