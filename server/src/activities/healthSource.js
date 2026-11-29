export class HealthSourceError extends Error {
  constructor(message, line) { super(message); this.line = line }
}

// Restricted, fully tokenized declaration grammar. Comments/strings never count
// as declarations. No statements that mutate values or forge output are allowed.
export function parseHealthBody(source) {
  let offset = 0; let line = 3
  const tokens = []
  const fail = message => { throw new HealthSourceError(message, line) }
  if (/\\u/i.test(source)) fail('Type Java characters directly; Unicode source escapes are not supported here.')
  while (offset < source.length) {
    const rest = source.slice(offset)
    if (/^\s/.test(rest)) { if (rest[0] === '\n' || (rest[0] === '\r' && rest[1] !== '\n')) line++; offset++; continue }
    if (rest.startsWith('//')) { const end = rest.search(/[\r\n]/); offset = end < 0 ? source.length : offset + end; continue }
    if (rest.startsWith('/*')) {
      const end = rest.indexOf('*/', 2)
      if (end < 0) fail('Close your block comment with */.')
      line += rest.slice(0, end + 2).split(/\r\n|\r|\n/).length - 1; offset += end + 2; continue
    }
    const token = rest.match(/^(?:"[^"\r\n\\]*"|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[fFdD]?|[A-Za-z_$][A-Za-z0-9_$]*|[=;.+\-()])/)
    if (!token) fail('Use numerical declarations and the two supplied output statements inside main().')
    tokens.push({ text: token[0], line }); offset += token[0].length
    if (tokens.length > 256) fail('Keep this activity to two declarations and the two supplied output statements.')
  }
  let i = 0
  const peek = () => tokens[i]?.text
  const error = message => { throw new HealthSourceError(message, tokens[i]?.line ?? line) }
  const take = expected => { if (peek() !== expected) error(`Expected ${expected}. Keep the supplied output statements unchanged.`); i++ }
  const type = () => { const value = peek(); if (!['int', 'float', 'double'].includes(value)) error('Choose int, float or double as the declared type.'); i++; return value }
  const sourceType = type(); take('calculatedHealth'); take('=')
  let sign = ''
  if (['+', '-'].includes(peek())) { sign = peek(); i++ }
  const literal = peek()
  if (!literal || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[fFdD]?$/.test(literal)) error('Assign a numerical literal to calculatedHealth, for example 60.5.')
  const original = Number(sign + literal.replace(/[fFdD]$/, ''))
  if (!Number.isFinite(original) || original < 0 || original > 100) error('Use calculatedHealth between 0 and 100.')
  i++; take(';')
  let targetType = null; let cast = null
  if (['int', 'float', 'double'].includes(peek())) {
    targetType = type(); take('health'); take('=')
    if (peek() === '(') { take('('); cast = type(); take(')') }
    take('calculatedHealth'); take(';')
  }
  for (const [label, variable] of [['originalHealth=', 'calculatedHealth'], ['health=', 'health']]) {
    for (const part of ['System', '.', 'out', '.', 'println', '(', `"${label}"`, '+', variable, ')', ';']) take(part)
  }
  if (i !== tokens.length) error('Keep only the two declarations and the two supplied output statements. Change the declarations to experiment.')
  return { sourceType, targetType, cast, original, literal }
}
