import { wrapSource } from '../diagnostics/sourceMap.js'

// Code outside an activity's supported grammar still goes to the real compiler,
// so learners get genuine Java errors. It is never instrumented and therefore
// cannot change the game or complete the task.
export async function runUninstrumented(body, error, executeJava, config, options) {
  const { sourceCode, sourceMap } = wrapSource('public class Main {\n    public static void main(String[] args) {\n', body, '\n    }\n}\n')
  const result = await executeJava({ sourceCode }, config, options)
  return { ...result, sourceMap, gameState: null, bridgeError: null, activityValidation: { passed: false, messages: [] }, sourceDiagnostic: { line: error.line, message: error.message } }
}
