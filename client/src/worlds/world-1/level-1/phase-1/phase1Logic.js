export const activityId = 'L1P1'
export const MAX_MESSAGE_LENGTH = 20
export const MIN_PRINTED_MESSAGES = 2
export const BUBBLE_INTERVAL = 3000
export const MAX_BUBBLES = 2
export const MAX_RISES = 4

// These rules drive the current practice UI, never database completion writes.
export function acceptedMessage(value) {
  if (typeof value !== 'string' || value.length > MAX_MESSAGE_LENGTH) return null
  return value.trim() || null
}

export function addBubble(bubbles, message, now) {
  const older = bubbles.map(bubble => ({ ...bubble, rises: bubble.rises + 1 }))
    .filter(bubble => bubble.rises < MAX_RISES)
  return [...older, { ...message, rises: 0, nextRiseAt: now + BUBBLE_INTERVAL }].slice(-MAX_BUBBLES)
}

export function advanceBubbles(bubbles, now) {
  if (!bubbles.some(bubble => now >= bubble.nextRiseAt)) return bubbles
  return bubbles.map(bubble => {
    const steps = now < bubble.nextRiseAt ? 0 : Math.floor((now - bubble.nextRiseAt) / BUBBLE_INTERVAL) + 1
    return { ...bubble, rises: bubble.rises + steps, nextRiseAt: bubble.nextRiseAt + steps * BUBBLE_INTERVAL }
  }).filter(bubble => bubble.rises < MAX_RISES)
}

export function lessonText(value = '') {
  return value.replace(/\\r\\n|\\n|\\r/g, '\n').replace(/\r\n?/g, '\n')
}

export function lessonSteps(value = '') {
  return lessonText(value).split('\n').map(line => line.trim().replace(/^\d+[.)]\s*/, '')).filter(Boolean)
}
