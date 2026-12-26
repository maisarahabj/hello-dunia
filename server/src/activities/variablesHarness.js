import { randomBytes } from 'node:crypto'
import { wrapSource } from '../diagnostics/sourceMap.js'
import { parseVariablesBody } from './variablesSource.js'

export function buildVariablesHarness(body) {
  // Java treats CR and CRLF as line endings too; parse and compile identical text.
  body = body.replace(/\r\n?/g, '\n')
  const { declarations, reportedVariables } = parseVariablesBody(body)
  const defaults = { avatarX: '80', avatarY: '0', avatarName: '"Dunia"', moveSpeed: '0.0', isVisible: 'true' }
  const values = Object.keys(defaults).map(name => Object.hasOwn(declarations, name) ? name : defaults[name]).join(', ')
  const nonce = randomBytes(16).toString('hex')
  // Learner code can only reach System.out.println, which writes to the captured
  // console. The original stream and helper names are outside the allowed grammar.
  const wrapped = wrapSource(`public class Main {
    public static void main(String[] args) throws Exception {
        System.setOut(new java.io.PrintStream(__Hd.console, true, java.nio.charset.StandardCharsets.UTF_8));
        try {
`, body, `
        __Hd.state(${values});
        } finally { __Hd.send(); }
    }
    private static class __Hd {
        static final java.io.PrintStream wire = System.out;
        static final java.io.ByteArrayOutputStream console = new java.io.ByteArrayOutputStream();
        static byte[] state;
        static void text(java.io.DataOutputStream out, String text) throws Exception {
            byte[] bytes = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
            out.writeInt(bytes.length); out.write(bytes);
        }
        static void state(int x, int y, String name, double speed, boolean visible) throws Exception {
            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
            java.io.DataOutputStream out = new java.io.DataOutputStream(bytes);
            out.writeInt(x); out.writeInt(y); text(out, name); out.writeDouble(speed); out.writeBoolean(visible);
            state = bytes.toByteArray();
        }
        static void send() throws Exception {
            System.out.flush();
            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
            java.io.DataOutputStream out = new java.io.DataOutputStream(bytes);
            out.writeInt(1); text(out, "${nonce}");
            byte[] output = console.toByteArray();
            int count = Math.min(output.length, 16384);
            out.writeInt(count); out.write(output, 0, count); out.writeBoolean(output.length > count);
            out.writeBoolean(state != null); if (state != null) out.write(state);
            wire.print(java.util.Base64.getEncoder().encodeToString(bytes.toByteArray()));
        }
    }
}`)
  return { ...wrapped, nonce, declarations, reportedVariables }
}

export function decodeVariablesFrame(stdout, nonce) {
  if (typeof stdout !== 'string' || stdout.length > 65536 || !/^[A-Za-z0-9+/]*={0,2}$/.test(stdout)) throw new Error('Missing or malformed internal game-state frame.')
  const bytes = Buffer.from(stdout, 'base64')
  if (bytes.toString('base64') !== stdout) throw new Error('Noncanonical internal game-state frame.')
  let offset = 0
  const need = count => { if (count < 0 || offset + count > bytes.length) throw new Error('Incomplete internal game-state frame.') }
  const int = () => { need(4); const value = bytes.readInt32BE(offset); offset += 4; return value }
  const text = max => { const count = int(); if (count > max) throw new Error('Internal text exceeds its limit.'); need(count); const value = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(offset, offset + count)); offset += count; return value }
  const flag = () => { need(1); const value = bytes[offset++]; if (value !== 0 && value !== 1) throw new Error('Invalid internal boolean.'); return Boolean(value) }
  if (int() !== 1 || text(32) !== nonce) throw new Error('The game-state frame does not belong to this execution.')
  const console = text(16384)
  const consoleTruncated = flag()
  let gameState = null
  if (flag()) {
    const avatarX = int(); const avatarY = int(); const avatarName = text(16384)
    need(8); const moveSpeed = bytes.readDoubleBE(offset); offset += 8
    gameState = { avatarX, avatarY, avatarName, moveSpeed, isVisible: flag() }
  }
  if (offset !== bytes.length) throw new Error('Unexpected bytes in internal game-state frame.')
  return { stdout: console, consoleTruncated, gameState }
}
