export const activityId = 'L2P1'

// Coordinates are local to the 774 × 650 Phaser workspace (Figma x=104,y=170).
export const TOKEN_LAYOUT = {
  double: { x: 70, y: 456, width: 136, height: 137, art: 'circle' },
  int: { x: 234, y: 445, width: 147, height: 136, art: 'triangle' },
  String: { x: 400, y: 450, width: 138, height: 131, art: 'square' },
  boolean: { x: 555, y: 473, width: 154, height: 103, art: 'halfCircle' },
}
export const SLOT_LAYOUT = {
  int: { x: 173, y: 180, width: 124, height: 130, tokenWidth: 128, tokenHeight: 118 },
  double: { x: 300, y: 184, width: 124, height: 130, tokenWidth: 120, tokenHeight: 121 },
  String: { x: 426, y: 182, width: 124, height: 130, tokenWidth: 120, tokenHeight: 114 },
  boolean: { x: 560, y: 187, width: 140, height: 130, tokenWidth: 140, tokenHeight: 94 },
}

export function matchingSpec(config) {
  const tokens = (config.tokens || []).map(token => ({ id: token.id, label: token.label, javaType: token.java_type }))
  const slots = (config.slots || []).map(slot => ({ id: slot.id, label: slot.label }))
  if (tokens.length !== 4 || slots.length !== 4 || new Set(tokens.map(token => token.id)).size !== 4 || new Set(slots.map(slot => slot.id)).size !== 4 || new Set(tokens.map(token => token.javaType)).size !== 4 || tokens.some(token => !token.id || !TOKEN_LAYOUT[token.javaType]) || slots.some(slot => !SLOT_LAYOUT[slot.id])) throw new Error('This matching activity needs four different data-type blocks and slots.')
  return { tokens, slots }
}

export function slotAtPoint(x, y) {
  return Object.entries(SLOT_LAYOUT).find(([, slot]) => Math.abs(x - slot.x) <= slot.width / 2 && Math.abs(y - slot.y) <= slot.height / 2)?.[0] ?? null
}

// Local practice state only. These results do not award scores or write progress.
export function placeToken(spec, placements, tokenId, slotId) {
  const token = spec.tokens.find(item => item.id === tokenId)
  const slot = spec.slots.find(item => item.id === slotId)
  let reason = null
  if (!token) reason = 'unknown-token'
  else if (Object.values(placements).includes(tokenId)) reason = 'already-placed'
  else if (!slot) reason = 'outside'
  else if (placements[slotId]) reason = 'occupied'
  else if (token.javaType !== slotId) reason = 'wrong-type'
  const next = reason ? placements : { ...placements, [slotId]: tokenId }
  const complete = spec.slots.every(item => {
    const matched = spec.tokens.find(candidate => candidate.id === next[item.id])
    return matched?.javaType === item.id
  })
  return { accepted: !reason, reason, placements: next, complete }
}

export function matchFeedback(result, token, slotId) {
  if (result.accepted) return result.complete ? 'All four values matched. Well done!' : `${token.label} belongs in ${slotId}. ${Object.keys(result.placements).length} of 4 matched.`
  if (result.reason === 'outside') return 'Drop the block into one of the four slots. Try again.'
  if (result.reason === 'occupied') return 'That slot already has a block. Try another slot.'
  if (result.reason === 'already-placed') return 'That block is already in its matching slot.'
  return `${token.label} is a ${token.javaType} value. Try its matching slot.`
}
