import { locateMainBody } from './variablesContract.mjs'

// Presentation only. The backend still parses, compiles and executes the code.
export function learnerStatements(source = '') {
  let body = source
  try { body = locateMainBody(source).body } catch { /* Already a statement snippet. */ }
  const lines = body.replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '').split('\n')
  const indent = Math.min(...lines.filter(line => line.trim()).map(line => line.match(/^\s*/)[0].length), 0x7fffffff)
  return lines.map(line => line.slice(Math.min(indent, line.match(/^\s*/)[0].length))).join('\n')
}
