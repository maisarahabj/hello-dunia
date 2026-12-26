export const MOVEMENT_BOUNDS = Object.freeze({ minX: -300, maxX: 300, maxY: 200 })
export const MOVEMENT_INPUTS = Object.freeze(['leftButton', 'rightButton', 'upButton'])
export const MOVEMENT_MISSIONS = Object.freeze({ leftButton: 'move_left', rightButton: 'move_right', upButton: 'jump' })
export function validateMovementState(state) {
  if (!state || typeof state !== 'object' || !state.initializers || typeof state.configId !== 'string' || !state.configId || !state.actions) throw new Error('The Java run did not report a verified movement configuration.')
  const { avatarX, avatarY } = state.initializers
  if (![avatarX, avatarY, state.avatarSpeed, state.jumpHeight].every(Number.isInteger) || Math.abs(avatarX) > 100000 || avatarY < 0 || avatarY > MOVEMENT_BOUNDS.maxY || state.avatarSpeed < 1 || state.avatarSpeed > 100 || state.jumpHeight < 1 || state.jumpHeight > 180) throw new Error('Use integer positions, a positive speed up to 100 and a jump height from 1 to 180. Starting height must be from 0 to 200.')
  for (const input of MOVEMENT_INPUTS) {
    const action = state.actions[input]
    if (!action || !Number.isInteger(action.dx) || !Number.isInteger(action.dy) || typeof action.enabled !== 'boolean') throw new Error('The Java run reported an invalid movement action.')
    if (action.enabled && (action.dx !== (input === 'leftButton' ? -state.avatarSpeed : input === 'rightButton' ? state.avatarSpeed : 0) || action.dy !== (input === 'upButton' ? state.jumpHeight : 0))) throw new Error('The verified action does not match the selected input.')
    if (!action.enabled && (action.dx !== 0 || action.dy !== 0)) throw new Error('Unsupported movement must not update the player.')
  }
  return { configId: state.configId, initializers: { avatarX, avatarY }, avatarSpeed: state.avatarSpeed, jumpHeight: state.jumpHeight, actions: Object.fromEntries(MOVEMENT_INPUTS.map(input => [input, { ...state.actions[input] }])) }
}
export function observedMovement(configuration, event) {
  const state = validateMovementState(configuration)
  const action = state.actions[event?.input]
  const from = event?.from, to = event?.to
  if (!action?.enabled || !from || !to || ![from.x, from.y, to.x, to.y].every(Number.isFinite)) return false
  if (from.x < MOVEMENT_BOUNDS.minX || from.x > MOVEMENT_BOUNDS.maxX || to.x < MOVEMENT_BOUNDS.minX || to.x > MOVEMENT_BOUNDS.maxX || from.y < 0 || to.y < 0 || from.y > MOVEMENT_BOUNDS.maxY || to.y > MOVEMENT_BOUNDS.maxY) return false
  if (event.input === 'upButton') return from.y === 0 && Math.abs(to.x - from.x) < .001 && Math.abs(to.y - action.dy) < .001
  const expected = Math.max(MOVEMENT_BOUNDS.minX, Math.min(MOVEMENT_BOUNDS.maxX, from.x + action.dx))
  return expected !== from.x && Math.abs(to.x - expected) < .001 && Math.abs(to.y - from.y) < .001
}
