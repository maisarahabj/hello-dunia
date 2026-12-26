import { analyseJava } from './javaAnalysis.js'
import { ExecutionError } from '../services/executionService.js'

export async function analyseBooleanSource(body, signal) {
  const invalid = () => new ExecutionError('boolean-analysis-unavailable', 503)
  const output = await analyseJava('BooleanSource', body, signal, 'boolean-analysis-unavailable')
  const [status, ...rows] = output.trim().split('\n')
  if (['SYNTAX', 'UNSUPPORTED'].includes(status)) return { status, declarations: {} }
  if (status !== 'OK') throw invalid()
  const declarations = {}
  for (const row of rows) {
    const [name, type, line] = row.split('\t')
    if (!['hasWeapon', 'isAlive', 'isSitting'].includes(name) || !['boolean', 'OTHER', 'SCOPED'].includes(type) || !Number.isInteger(Number(line))) throw invalid()
    if (declarations[name]) return { status: 'SYNTAX', declarations: {} }
    declarations[name] = { type, line: Number(line) }
  }
  return { status, declarations }
}
