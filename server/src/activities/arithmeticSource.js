export class ArithmeticSourceError extends Error {
  constructor(message, line) { super(message); this.line = line }
}

const TYPES = new Set(['int', 'long', 'float', 'double'])
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%='])
const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 }
const RESERVED = /^(?:__.*|System|Main|String|int|long|float|double|args)$/

// Small, fully tokenized Java grammar: numeric declarations, assignments and
// System.out.println(). Only source accepted here is ever instrumented, so
// comments, strings and extra classes cannot imitate a declaration or a result.
export function parseArithmeticBody(source) {
  let offset = 0; let line = 1
  const tokens = []
  const fail = message => { throw new ArithmeticSourceError(message, line) }
  if (/\\u/i.test(source)) fail('Type Java characters directly; Unicode source escapes are not supported here.')
  while (offset < source.length) {
    const rest = source.slice(offset)
    if (/^\s/.test(rest)) { if (rest[0] === '\n') line++; offset++; continue }
    if (rest.startsWith('//')) { const end = rest.indexOf('\n'); offset = end < 0 ? source.length : offset + end; continue }
    if (rest.startsWith('/*')) {
      const end = rest.indexOf('*/', 2)
      if (end < 0) fail('Close your block comment with */.')
      line += rest.slice(0, end).split('\n').length - 1; offset += end + 2; continue
    }
    const match = rest.match(/^(?:"(?:[^"\n\\]|\\.)*"|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[fFdDlL]?|[A-Za-z_$][A-Za-z0-9_$]*|\+\+|--|[+\-*/%]=|[=;.+\-*/%()])/)
    if (!match) fail(`${JSON.stringify(rest[0])} is not used in this activity. Use variable declarations and arithmetic operators.`)
    const text = match[0]
    tokens.push({ kind: text[0] === '"' ? 'string' : /^\.?\d/.test(text) ? 'number' : /^[A-Za-z_$]/.test(text) ? 'word' : 'operator', text, line })
    offset += text.length
    if (tokens.length > 1024) fail('Use a shorter program for this activity.')
  }

  let index = 0
  const declarations = {}
  const assignments = []
  const peek = (ahead = 0) => tokens[index + ahead]?.text
  // A missing token is reported on the line that should have contained it.
  const error = (message, token = tokens[index] ?? tokens.at(-1)) => { throw new ArithmeticSourceError(message, token?.line ?? line) }
  const take = expected => { if (peek() !== expected) error(`Expected ${expected}`, tokens[index - 1] ?? tokens[index]); index++ }

  function primary(depth, strings) {
    if (depth > 32) error('Use fewer nested parentheses.')
    const token = tokens[index]
    if (!token) error('Finish this calculation.')
    if (token.text === '+' || token.text === '-') { index++; return { kind: 'unary', operator: token.text, value: primary(depth + 1, strings) } }
    if (token.text === '(') {
      if (TYPES.has(peek(1)) && peek(2) === ')') { const type = peek(1); index += 3; return { kind: 'cast', type, value: primary(depth + 1, strings) } }
      index++; const value = expression(0, depth + 1, strings); take(')'); return value
    }
    if (token.kind === 'number') { index++; return { kind: 'number' } }
    if (token.kind === 'string' && strings) { index++; return { kind: 'string' } }
    if (token.kind === 'word') {
      if (!Object.hasOwn(declarations, token.text)) error(`${token.text} has not been declared above this line.`)
      index++; return { kind: 'name', name: token.text }
    }
    error('Use a number, a variable name or a calculation here.')
  }
  function expression(minimum, depth, strings = false) {
    let left = primary(depth, strings)
    while (Object.hasOwn(PRECEDENCE, peek() ?? '') && PRECEDENCE[peek()] >= minimum) {
      const operator = peek(); index++
      left = { kind: 'binary', operator, left, right: expression(PRECEDENCE[operator] + 1, depth + 1, strings) }
    }
    return left
  }

  while (index < tokens.length) {
    const token = tokens[index]
    if (TYPES.has(token.text)) {
      index++
      const name = peek()
      if (tokens[index]?.kind !== 'word' || RESERVED.test(name)) error('Write a variable name after the type.')
      if (Object.hasOwn(declarations, name)) error(`${name} has already been declared.`)
      index++; take('=')
      const value = expression(0, 0); take(';')
      declarations[name] = { type: token.text, value, line: token.line }
    } else if (token.text === 'System') {
      for (const part of ['System', '.', 'out', '.', 'println', '(']) take(part)
      if (peek() !== ')') expression(0, 0, true)
      take(')'); take(';')
    } else if (token.kind === 'word' && Object.hasOwn(declarations, token.text)) {
      index++
      if (['++', '--'].includes(peek())) { index++; assignments.push({ name: token.text, value: null, line: token.line }) }
      else {
        if (!ASSIGN.has(peek())) error('Expected =')
        index++; assignments.push({ name: token.text, value: expression(0, 0), line: token.line })
      }
      take(';')
    } else if (token.text === 'public' || token.text === 'class') error('Write only the statements here. Hello Dunia adds the class and main() for you.')
    else error('Use variable declarations with arithmetic, for example: double total = 1.5 + 2;')
  }
  // Something missing has no line of its own, so none is reported.
  for (const name of ['health', 'coins', 'newHealth', 'newCoins']) {
    if (!Object.hasOwn(declarations, name)) throw new ArithmeticSourceError(name.startsWith('new') ? `Your code does not create ${name} yet. Check the variables listed in Your Task.` : `Keep the supplied ${name} variable at the top of your code.`, null)
  }
  return { declarations, assignments }
}

const references = (node, names) => {
  if (!node) return false
  if (node.kind === 'name') return names.has(node.name)
  return [node.value, node.left, node.right].some(child => child && references(child, names))
}
const strip = node => node.kind === 'cast' || (node.kind === 'unary' && node.operator === '+') ? strip(node.value) : node

// True only when the initializer adds to / subtracts from the original itself.
// "health * 0 + 3.5" and "health - health + 3.5" mention health but hide a
// hardcoded answer, so mere mention of the variable is not enough.
export function usesOriginal({ declarations, assignments }, target, original, operator) {
  const derived = new Set([original])
  for (const [name, declaration] of Object.entries(declarations)) if (references(declaration.value, derived)) derived.add(name)
  for (const { name, value } of assignments) if (value && references(value, derived)) derived.add(name)
  const terms = []; const operators = new Set()
  const flatten = (node, sign) => {
    node = strip(node)
    if (node.kind === 'unary') return flatten(node.value, -sign)
    if (node.kind === 'binary' && ['+', '-'].includes(node.operator)) {
      operators.add(node.operator)
      flatten(node.left, sign); flatten(node.right, node.operator === '-' ? -sign : sign)
    } else terms.push({ node, sign })
  }
  flatten(declarations[target].value, 1)
  let direct = 0
  for (const { node, sign } of terms) {
    if (node.kind === 'name' && node.name === original) direct += sign
    else if (references(node, derived)) return false
  }
  return direct > 0 && operators.has(operator)
}
