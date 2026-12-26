import { randomBytes } from 'node:crypto'
import { analyseJava } from './javaAnalysis.js'
import { executeJava } from '../services/executionService.js'
import { wrapSource } from '../diagnostics/sourceMap.js'
import { validateItems, ITEM_MISSIONS } from '../../../shared/itemArrayContract.mjs'

const prefix = 'public class Main {\n public static void main(String[] args) throws Exception {\n'
const suffix = '\n }\n}\n'
const helpers = `
 static int __lastRead=-1;
 static String[] __initialItems;
 static java.util.Map<String,Integer> __origins=new java.util.HashMap<>();
 static java.util.List<Object[]> __writes=new java.util.ArrayList<>(),__prints=new java.util.ArrayList<>();
 static String[] __initial(String[] a){__initialItems=a.clone();return a;}
 static String __read(String[] a,int i){String v=a[i];__lastRead=i;return v;}
 static String __write(String[] a,int i,String v){String before=a[i];a[i]=v;if(__writes.size()>=256)throw new IllegalStateException("Too many array operations");__writes.add(new Object[]{i,before,v});return v;}
 static String __value(String name,String v,int origin){__origins.put(name,origin);return v;}
 static Object __printed(Object v,int origin){if(__prints.size()>=256)throw new IllegalStateException("Too much output");__prints.add(new Object[]{origin,String.valueOf(v)});return v;}
 static void __string(java.io.DataOutputStream out,String v)throws Exception{if(v==null){out.writeInt(-1);return;}byte[] b=v.getBytes(java.nio.charset.StandardCharsets.UTF_8);if(b.length>4096)throw new IllegalStateException("Item value is too long");out.writeInt(b.length);out.write(b);}
 static void __array(java.io.DataOutputStream out,String[] a)throws Exception{if(a==null||a.length>256)throw new IllegalStateException("Too many item slots");out.writeInt(a.length);for(String v:a)__string(out,v);}
`
export async function executeItemArray(source, activity, config, options = {}) {
  const run = options.executeJava || executeJava
  const wrapped = wrapSource(prefix, source, suffix)
  const metadata = await analyseJava('ItemArraySource', wrapped.sourceCode, options.signal, 'item-array-analysis-unavailable')
  if (!metadata.startsWith('OK\n')) {
    const result = await run({ sourceCode: wrapped.sourceCode }, config, options)
    return { ...result, sourceMap: wrapped.sourceMap, gameState: null, activityValidation: { passed: false, messages: [] }, sourceDiagnostic: { line: null, message: 'Declare String[] items, then use indexed assignments, indexed access and print statements. Keep this activity focused on arrays.' } }
  }
  const nonce = randomBytes(16).toString('hex')
  const edits = new Map()
  for (const row of metadata.trim().split('\n').slice(1)) {
    const [offset, encoded] = row.split('\t'), at = Number(offset)
    if (!Number.isInteger(at) || at < 0 || at > wrapped.sourceCode.length) throw new Error('Invalid item-array source metadata')
    const entry = edits.get(at) ?? { remove: 0, text: [] }
    if (/^R[0-9]+$/.test(encoded)) entry.remove = Number(encoded.slice(1))
    else if(encoded.startsWith('E:'))entry.text.unshift(Buffer.from(encoded.slice(2),'base64').toString('utf8'))
    else entry.text.push(Buffer.from(encoded, 'base64').toString('utf8'))
    edits.set(at, entry)
  }
  let instrumented = wrapped.sourceCode
  for (const [at, edit] of [...edits].sort((a,b) => b[0]-a[0])) instrumented = instrumented.slice(0,at) + edit.text.join('') + wrapped.sourceCode.slice(at,at+edit.remove).replace(/[^\n]/g,'') + instrumented.slice(at+edit.remove)
  const setup = 'java.io.PrintStream __wire=System.out;java.io.ByteArrayOutputStream __console=new java.io.ByteArrayOutputStream(){public synchronized void write(int b){if(count>=4096)throw new IllegalStateException("Output limit exceeded");super.write(b);}public synchronized void write(byte[] b,int o,int n){if(count+n>4096)throw new IllegalStateException("Output limit exceeded");super.write(b,o,n);}};System.setOut(new java.io.PrintStream(__console,true,java.nio.charset.StandardCharsets.UTF_8));try{'
  const finish = `System.out.flush();java.io.ByteArrayOutputStream __buffer=new java.io.ByteArrayOutputStream();java.io.DataOutputStream __frame=new java.io.DataOutputStream(__buffer);__frame.write("${nonce}".getBytes(java.nio.charset.StandardCharsets.US_ASCII));__array(__frame,__initialItems);__array(__frame,items);__frame.writeInt(__writes.size());for(Object[] __w:__writes){__frame.writeInt((Integer)__w[0]);__string(__frame,(String)__w[1]);__string(__frame,(String)__w[2]);}__frame.writeInt(__prints.size());for(Object[] __p:__prints){__frame.writeInt((Integer)__p[0]);__string(__frame,(String)__p[1]);}__frame.write(__console.toByteArray());__wire.print(java.util.Base64.getEncoder().encodeToString(__buffer.toByteArray()));}catch(Throwable __failure){System.out.flush();__wire.print(__console.toString(java.nio.charset.StandardCharsets.UTF_8));throw __failure;}`
  // Added code contains no newlines inside learner source: line mapping stays exact.
  instrumented = instrumented.replace(prefix, prefix.trimEnd() + setup + '\n')
  instrumented = instrumented.slice(0,-suffix.length) + '\n' + finish + '\n }' + helpers + '\n}\n'
  const result = await run({ sourceCode: instrumented }, config, options)
  const response = { ...result, sourceMap: wrapped.sourceMap, gameState: null, bridgeError: null, activityValidation: { passed: false, messages: [] } }
  if (result.status?.id === 6) return { ...response, stdout: null, compile_output: null, stderr: null, bridgeFailure: true }
  if (result.status?.id !== 3) {
    const match=result.stderr?.match(/ArrayIndexOutOfBoundsException:.*?out of bounds for length (\d+)/)
    if(match)response.arrayIndexLength=Number(match[1])
    return response
  }
  let frame
  try { frame = decodeItemFrame(result.stdout, nonce) } catch { return { ...response, stdout: null, bridgeFailure: true } }
  response.stdout = frame.stdout
  try { response.gameState = validateItems(frame.items, activity.validation_rules, options.completed === true) }
  catch (error) { response.bridgeError = error.message; return response }
  const missions = activity.validation_rules.required_missions
  const next = missions.find(m => !(options.completedMissions ?? []).includes(m.id))
  let earned = false
  if (next && JSON.stringify(frame.items) === JSON.stringify(next.expected_array)) {
    if (next.id === 'fill') earned = JSON.stringify(frame.initial) === JSON.stringify(next.expected_array)
    if (next.id === 'replace') earned = frame.writes.some(w => w.index === next.index && w.before === next.previous_value && w.after === next.new_value)
    if (next.id === 'access') earned = frame.prints.some(p => p.index === next.index && p.value === next.expected_console_output) && frame.stdout.replace(/\r\n?/g,'\n').trim() === next.expected_console_output
  }
  const missionId = earned && ITEM_MISSIONS.includes(next?.id) ? next.id : null
  response.verifiedItemArray = { missionId, state: response.gameState }
  response.activityValidation = { passed: missionId === 'access' || options.completed === true, missionId, messages: [options.completed ? 'Free exploration: your items are ready.' : earned ? 'Objective completed. Continue with the next step.' : 'Your items are ready. Review the current objective and use the requested array operation.'] }
  return response
}
export function decodeItemFrame(stdout, nonce) {
  if (typeof stdout !== 'string' || stdout.length > 32768) throw new Error('Missing item-array frame')
  const bytes = Buffer.from(stdout,'base64')
  if (bytes.toString('base64') !== stdout || bytes.length < 32 || bytes.toString('ascii',0,32) !== nonce) throw new Error('Invalid item-array frame')
  let at = 32
  const integer = () => { if(at+4>bytes.length)throw new Error('Truncated frame'); const v=bytes.readInt32BE(at);at+=4;return v }
  const count = () => { const n=integer();if(n<0||n>256)throw new Error('Invalid frame count');return n }
  const string = () => {const n=integer();if(n===-1)return null;if(n<0||n>4096||at+n>bytes.length)throw new Error('Invalid frame string');const s=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(at,at+n));at+=n;return s}
  const array = () => Array.from({length:count()},string)
  const initial=array(),items=array(),writes=Array.from({length:count()},()=>({index:integer(),before:string(),after:string()})),prints=Array.from({length:count()},()=>({index:integer(),value:string()}))
  if(bytes.length-at>4096)throw new Error('Output limit exceeded')
  return {initial,items,writes,prints,stdout:bytes.toString('utf8',at)}
}
