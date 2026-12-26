export const MAIN_PREFIX = 'public class Main {\n    public static void main(String[] args) {\n'
export const MAIN_SUFFIX = '    }\n}\n'
export const VARIABLE_TYPES = Object.freeze({ avatarX: 'int', avatarY: 'int', avatarName: 'String', moveSpeed: 'double', isVisible: 'boolean' })
export const VARIABLES_STARTER = `${MAIN_PREFIX}        int avatarX = 80;\n        // Continue with the remaining declarations and print statements.\n        System.out.println("avatarX=" + avatarX);\n${MAIN_SUFFIX}`

// Finds the code inside main() and where it starts in the editor, so server
// line numbers can be shown as editor line numbers for any class layout.
export function locateMainBody(source) {
  // Pasted programs need not reproduce the editor's indentation or final LF.
  // Normalize rich-text indentation without changing spaces inside literals.
  const normalized = source.replace(/\r\n?/g, '\n').replace(/^[\t \u00a0]+/gm, indentation => indentation.replace(/\u00a0/g, ' '))
  const at = (start, body) => {
    const before = normalized.slice(0, start)
    return { body, line: before.split('\n').length, column: before.length - before.lastIndexOf('\n') - 1 }
  }
  if (normalized.startsWith(MAIN_PREFIX) && normalized.endsWith(MAIN_SUFFIX)) return at(MAIN_PREFIX.length, normalized.slice(MAIN_PREFIX.length, -MAIN_SUFFIX.length))
  const match = normalized.match(/^\s*public\s+class\s+Main\s*\{\s*public\s+static\s+void\s+main\s*\(\s*String\s*\[\s*\]\s+args\s*\)\s*\{([\s\S]*?)\}\s*\}\s*$/d)
  if (!match) throw new Error('Keep public class Main and public static void main(String[] args). Edit the declarations and output statements inside main().')
  // The server still parses every body token and rejects extra classes/methods.
  const start = match.indices[1][0] + (match[1].startsWith('\n') ? 1 : 0)
  return at(start, match[1].replace(/^\n/, '').replace(/[\t ]+$/, ''))
}

export const mainBodyFromSource = source => locateMainBody(source).body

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
