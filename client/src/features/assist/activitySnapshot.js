// What the learner currently has on screen, read only when they send a message.
let readEditor = null

export function shareEditor(read) {
  readEditor = read
  return () => { if (readEditor === read) readEditor = null }
}

export function activitySnapshot(root = document) {
  const editorCode = readEditor?.()
  if (typeof editorCode === 'string') return editorCode.length <= 16384 ? { editorCode } : {}
  // Visual workspaces already announce their state for screen readers.
  const feedback = [...root.querySelectorAll('[role="alert"], [role="status"], output, [aria-live]')]
    .filter(node => !node.closest('.activity-panel, .hint-popover'))
    .map(node => node.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const interaction = [...new Set(feedback)].join(' | ').slice(0, 600)
  return interaction ? { interaction } : {}
}
