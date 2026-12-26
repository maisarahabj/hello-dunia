import { randomBytes } from 'node:crypto'
import { executeJava } from '../services/executionService.js'
import { analyseBooleanSource } from './booleanSource.js'
import { runUninstrumented } from './plainRun.js'
import { wrapSource } from '../diagnostics/sourceMap.js'
import { parseConfiguration } from './phase1Validation.js'
import { validateBooleanState } from '../../../shared/booleanContract.mjs'

export async function executeBooleans(source, activity, config, options = {}) {
  const run = options.executeJava || executeJava
  const body = source.replace(/\r\n?/g, '\n')
  const analysis = await analyseBooleanSource(body, options.signal)
  const rules = parseConfiguration(activity.validation_rules)
  const invalid = Object.entries(analysis.declarations).find(([, declaration]) => declaration.type !== 'boolean')
  if (analysis.status !== 'OK' || invalid || !analysis.declarations.hasWeapon) {
    const message = invalid ? rules.feedback.invalid_optional_type : analysis.status === 'UNSUPPORTED' ? 'Use boolean declarations, expressions and assignments for this activity.' : !analysis.declarations.hasWeapon && analysis.status === 'OK' ? 'Review the player variable listed in Your Task.' : 'Review the Java statements in your editor.'
    return runUninstrumented(body, { line: invalid?.[1].line ?? null, message }, run, config, options)
  }
  const nonce = randomBytes(16).toString('hex')
  const alive = analysis.declarations.isAlive ? 'isAlive' : 'true'
  const sitting = analysis.declarations.isSitting ? 'isSitting' : 'false'
  const { sourceCode, sourceMap } = wrapSource('public class Main { public static void main(String[] args) throws Exception {\nSystem.setOut(new java.io.PrintStream(__Hd.console, true, java.nio.charset.StandardCharsets.UTF_8)); try {\n', body, `
__Hd.state(hasWeapon, ${alive}, ${sitting});
} finally { __Hd.send(); } }
private static class __Hd {
static final java.io.PrintStream wire = System.out;
static final java.io.ByteArrayOutputStream console = new java.io.ByteArrayOutputStream();
static boolean[] values;
static void state(boolean weapon, boolean alive, boolean sitting) { values = new boolean[]{weapon, alive, sitting}; }
static void send() throws Exception {
System.out.flush();
java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream(); java.io.DataOutputStream out = new java.io.DataOutputStream(bytes);
out.write("${nonce}".getBytes(java.nio.charset.StandardCharsets.US_ASCII)); out.writeBoolean(values != null);
for (int i=0;i<3;i++) out.writeBoolean(values != null && values[i]);
byte[] output=console.toByteArray(); out.writeBoolean(output.length>16384); out.write(output,0,Math.min(output.length,16384));
wire.print(java.util.Base64.getEncoder().encodeToString(bytes.toByteArray()));
}
}
}
`)
  const result = await run({ sourceCode }, config, options)
  const response = { ...result, sourceMap, stdout: null, gameState: null, activityValidation: null, bridgeError: null }
  let frame
  try { frame = decodeBooleanFrame(result.stdout, nonce) } catch { response.bridgeFailure = result.status.id === 3; return response }
  response.stdout = frame.stdout
  if (frame.truncated) response.truncated = [...new Set([...(result.truncated ?? []), 'stdout'])]
  if (result.status.id !== 3) return response
  try { response.gameState = validateBooleanState(frame.state) } catch (error) { response.bridgeError = error.message; return response }
  const state = response.gameState
  const expected = rules.required_missions[0].expected_effective_values
  const passed = Object.entries(expected).every(([key, value]) => state[key] === value)
  const messages = []
  if (!state.hasWeapon) messages.push(rules.feedback.hasWeapon_false)
  if (!state.isAlive) messages.push(rules.feedback.isAlive_false)
  if (state.isSitting) messages.push(rules.feedback.isSitting_true)
  response.activityValidation = { passed, messages }
  return response
}
export function decodeBooleanFrame(stdout, nonce) {
  if (typeof stdout !== 'string' || stdout.length > 65536) throw new Error('Missing boolean state.')
  const bytes = Buffer.from(stdout, 'base64')
  if (bytes.toString('base64') !== stdout || bytes.length < 37 || bytes.toString('ascii', 0, 32) !== nonce || [...bytes.subarray(32, 37)].some(byte => byte !== 0 && byte !== 1) || bytes.length > 16421) throw new Error('Invalid boolean state frame.')
  return { state: bytes[32] ? { hasWeapon: Boolean(bytes[33]), isAlive: Boolean(bytes[34]), isSitting: Boolean(bytes[35]) } : null, truncated: Boolean(bytes[36]), stdout: bytes.toString('utf8', 37) }
}
