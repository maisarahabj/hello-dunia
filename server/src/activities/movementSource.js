import { analyseJava } from './javaAnalysis.js'
import { ExecutionError } from '../services/executionService.js'

export async function analyseMovementSource(body, signal, switchMode = false) {
  const invalid = () => new ExecutionError('movement-analysis-unavailable', 503)
  const output = await analyseJava('MovementSource', body, signal, 'movement-analysis-unavailable', switchMode ? 'switch' : '')
  const [status, ...rows] = output.trim().split('\n')
  const result = { status, declarations: {}, branches: {}, cases: [], writes: [], end: 0 }
  if (['SYNTAX', 'UNSUPPORTED'].includes(status)) return result
  if (status !== 'OK') throw invalid()
  for (const row of rows) {
    const [kind, name, a, b] = row.split('\t')
    if (kind === 'END') result.end = Number(name)
    else if (kind === 'DECL') result.declarations[name] = { start: Number(a), end: Number(b) }
    else if (kind === 'CASE') result.cases.push({index:Number(name),label:Buffer.from(a,'base64').toString('utf8'),offset:Number(b),break:row.split('\t')[4]==='1'})
    else if (kind === 'WRITE') result.writes.push(Number(name))
    else if (kind === 'BRANCH') result.branches[name] = { horizontal: a === '1', vertical: b === '1' }
    else throw invalid()
  }
  if (Object.keys(result.declarations).length !== 4 || !Number.isInteger(result.end) || Object.values(result.declarations).some(d => !Number.isInteger(d.start) || d.start < 0 || d.end <= d.start || d.end > body.length)) throw invalid()
  return result
}
