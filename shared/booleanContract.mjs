export const BOOLEAN_INITIAL = Object.freeze({ hasWeapon: false, isAlive: true, isSitting: false })
export function validateBooleanState(state) {
  if (!state || ['hasWeapon', 'isAlive', 'isSitting'].some(key => typeof state[key] !== 'boolean')) throw new Error('The Java run did not report valid boolean player values.')
  return { hasWeapon: state.hasWeapon, isAlive: state.isAlive, isSitting: state.isSitting }
}
export function booleanPose(state) {
  return !state.isAlive ? 'lying' : state.isSitting ? 'sitting' : state.hasWeapon ? 'equipped' : 'standing'
}
