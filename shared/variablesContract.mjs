export const MAIN_PREFIX = 'public class Main {\n    public static void main(String[] args) {\n'
export const MAIN_SUFFIX = '    }\n}\n'
export const VARIABLE_TYPES = Object.freeze({ avatarX: 'int', avatarY: 'int', avatarName: 'String', moveSpeed: 'double', isVisible: 'boolean' })
export const VARIABLES_STARTER = `${MAIN_PREFIX}        // Declare the five variables here, following Your Task.\n        \n${MAIN_SUFFIX}`

export function mainBodyFromSource(source) {
  if (!source.startsWith(MAIN_PREFIX) || !source.endsWith(MAIN_SUFFIX)) throw new Error('Keep the Main class and main method unchanged. Edit only inside main().')
  return source.slice(MAIN_PREFIX.length, -MAIN_SUFFIX.length)
}

export function variablesStarterCode(source) {
  try { mainBodyFromSource(source); return source }
  catch { return VARIABLES_STARTER }
}

// Presentation safety, not task grading: experiments may use other safe values.
export function validateGameState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state) || Object.keys(state).length !== 5 || Object.keys(state).some(key => !Object.hasOwn(VARIABLE_TYPES, key))) throw new Error('The Java runner returned an invalid game state.')
  for (const key of ['avatarX', 'avatarY']) if (!Number.isInteger(state[key])) throw new Error(`${key} must be an int.`)
  if (state.avatarX < 0 || state.avatarX > 480 || state.avatarY < 0 || state.avatarY > 240) throw new Error('Use avatarX between 0 and 480, and avatarY between 0 and 240.')
  if (typeof state.avatarName !== 'string' || !state.avatarName.trim() || [...state.avatarName].length > 64 || /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(state.avatarName)) throw new Error('avatarName must contain 1–64 characters on one line.')
  if (typeof state.moveSpeed !== 'number' || !Number.isFinite(state.moveSpeed) || state.moveSpeed < 0 || state.moveSpeed > 10) throw new Error('moveSpeed must be a finite double between 0 and 10.')
  if (typeof state.isVisible !== 'boolean') throw new Error('isVisible must be a boolean.')
  return { avatarX: state.avatarX, avatarY: state.avatarY, avatarName: state.avatarName, moveSpeed: state.moveSpeed, isVisible: state.isVisible }
}
