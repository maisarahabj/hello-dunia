import { randomBytes } from 'node:crypto'
import { executeJava } from '../services/executionService.js'
import { validateStatsState } from '../../../shared/arithmeticContract.mjs'
import { validateArithmeticActivity } from '../validators/arithmeticActivity.js'
import { wrapSource } from '../diagnostics/sourceMap.js'
import { runUninstrumented } from './plainRun.js'
import { ArithmeticSourceError, parseArithmeticBody } from './arithmeticSource.js'

function harness(body, nonce) {
  return wrapSource(`public class Main { public static void main(String[] args) throws Exception { System.setOut(new java.io.PrintStream(__Hd.console, true, java.nio.charset.StandardCharsets.UTF_8)); try {
`, body, `
__Hd.state(health, coins, newHealth, newCoins);
} finally { __Hd.send(); } }
    private static class __Hd {
        static final java.io.PrintStream wire = System.out;
        static final java.io.ByteArrayOutputStream console = new java.io.ByteArrayOutputStream();
        static double[] values;
        static void state(double... reported) { values = reported; }
        static void send() throws Exception {
            System.out.flush();
            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
            java.io.DataOutputStream out = new java.io.DataOutputStream(bytes);
            out.write("${nonce}".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            out.writeBoolean(values != null);
            for (int i = 0; i < 4; i++) out.writeDouble(values == null ? 0 : values[i]);
            byte[] output = console.toByteArray();
            out.writeBoolean(output.length > 16384);
            out.write(output, 0, Math.min(output.length, 16384));
            wire.print(java.util.Base64.getEncoder().encodeToString(bytes.toByteArray()));
        }
    }
}
`)
}

export function decodeArithmeticFrame(stdout, nonce) {
  if (typeof stdout !== 'string' || stdout.length > 65536) throw new Error('Missing player stats frame.')
  const bytes = Buffer.from(stdout, 'base64')
  if (bytes.toString('base64') !== stdout || bytes.length < 66 || bytes.toString('ascii', 0, 32) !== nonce) throw new Error('The player stats frame does not belong to this execution.')
  const [health, coins, newHealth, newCoins] = [33, 41, 49, 57].map(offset => bytes.readDoubleBE(offset))
  return { state: bytes[32] === 1 ? { health, coins, newHealth, newCoins } : null, truncated: bytes[65] === 1, stdout: bytes.toString('utf8', 66) }
}

export async function executeArithmetic(source, activity, config, options = {}) {
  const run = options.executeJava || executeJava
  const body = source.replace(/\r\n?/g, '\n')
  let parsed
  try { parsed = parseArithmeticBody(body) }
  catch (error) {
    if (!(error instanceof ArithmeticSourceError)) throw error
    return runUninstrumented(body, error, run, config, options)
  }
  const nonce = randomBytes(16).toString('hex')
  const { sourceCode, sourceMap } = harness(body, nonce)
  const result = await run({ sourceCode }, config, options)
  const response = { ...result, sourceMap, stdout: null, gameState: null, activityValidation: null, bridgeError: null, sourceDiagnostic: null }
  let frame
  try { frame = decodeArithmeticFrame(result.stdout, nonce) }
  catch {
    response.bridgeFailure = result.status.id === 3
    return response
  }
  response.stdout = frame.stdout
  if (frame.truncated) response.truncated = [...new Set([...(result.truncated || []), 'stdout'])]
  if (result.status.id !== 3) return response
  response.activityValidation = validateArithmeticActivity(activity, parsed, frame.state)
  // Wrong declared types are reported as task feedback and never reach the HUD.
  if (response.activityValidation.checks.some(check => check.kind === 'type')) return response
  try { response.gameState = validateStatsState(frame.state) }
  catch (error) { response.bridgeError = error.message; response.activityValidation = { ...response.activityValidation, passed: false } }
  if (response.gameState) {
    const validation = response.activityValidation
    validation.completedSteps = validation.checks.some(check => check.kind === 'original') ? [] : ['newHealth', 'newCoins'].filter(name => !validation.checks.some(check => check.name === name))
  }
  return response
}
