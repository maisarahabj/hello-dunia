// Readers expose only visible learner state, evaluated when SEND is pressed.
let readEditor = null
let readInteraction = null

export function shareEditor(read) {
  readEditor = read
  return () => { if (readEditor === read) readEditor = null }
}

export function shareInteraction(read) {
  readInteraction = read
  return () => { if (readInteraction === read) readInteraction = null }
}

export function activitySnapshot(root = document) {
  const snapshot = {}
  const editorCode = readEditor?.()
  if (typeof editorCode === 'string' && editorCode.length <= 16384) snapshot.editorCode = editorCode
  let visible = ''
  try {
    const state = readInteraction?.()
    if (state !== undefined) visible = typeof state === 'string' ? state : JSON.stringify(state)
  } catch { /* The accessible feedback remains a fallback. */ }
  const feedback = [...root.querySelectorAll('[role="alert"], [role="status"], output, [aria-live]')]
    .filter(node => !node.closest('.activity-panel, .hint-popover'))
    .map(node => node.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const interaction = [visible, ...new Set(feedback)].filter(Boolean).join(' | ').slice(0, 600)
  if (interaction) snapshot.interaction = interaction
  return snapshot
}
