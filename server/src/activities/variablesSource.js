import { VARIABLE_TYPES } from '../../../shared/variablesContract.mjs'

export class VariablesSourceError extends Error {
  constructor(message, line) { super(message); this.line = line }
}

// A deliberately small Java grammar for this declarations activity. Every byte
// is tokenized and every token is parsed. Arbitrary Java is never instrumented.
export function parseVariablesBody(source) {
  let offset = 0; let line = 1
  const tokens = []
  const fail = message => { throw new VariablesSourceError(message, line) }
  if (/\\u/i.test(source)) fail('Unicode source escapes are not supported in this activity. Type the characters directly.')
  while (offset < source.length) {
    const rest = source.slice(offset)
    const character = rest[0]
    if (/\s/.test(character)) { if (character === '\n') line++; offset++; continue }
    if (rest.startsWith('//')) { const end = source.indexOf('\n', offset); offset = end < 0 ? source.length : end; continue }
    if (rest.startsWith('/*')) {
      const end = source.indexOf('*/', offset + 2)
      if (end < 0) fail('Close the block comment with */.')
      line += source.slice(offset, end + 2).split('\n').length - 1; offset = end + 2; continue
    }
    if (character === '"') {
      let end = offset + 1
      while (end < source.length && source[end] !== '"') {
        if (source[end] === '\n' || source[end] === '\r') fail('Keep Java string literals on one line.')
        if (source[end] === '\\') end++
        end++
      }
      if (end >= source.length) fail('Close the string with a double quotation mark.')
      tokens.push({ kind: 'string', text: source.slice(offset, end + 1), line }); offset = end + 1
    } else {
      const number = rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)
      const word = rest.match(/^[A-Za-z_$][A-Za-z0-9_$]*/)
      const operator = rest.match(/^(?:&&|\|\||==|!=|<=|>=|[=;.+\-*/%()!<>])/)
      const match = number || word || operator
      if (!match) fail(`Unsupported character ${JSON.stringify(character)}. This activity accepts declarations, expressions and System.out.println().`)
      tokens.push({ kind: number ? 'number' : word ? 'word' : 'operator', text: match[0], line }); offset += match[0].length
    }
    if (tokens.length > 2048) fail('Use a shorter program for this activity.')
  }
  let index = 0
  const declarations = {}
  const reportedVariables = new Set()
  const peek = () => tokens[index]?.text
  const error = message => { throw new VariablesSourceError(message, tokens[index]?.line ?? line) }
  const take = expected => { if (peek() !== expected) error(`Expected ${expected}.`); index++ }
  const precedence = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 }
  function expression(minimum = 0, depth = 0) {
    if (depth > 32) error('Use fewer nested parentheses.')
    if (['+', '-', '!'].includes(peek())) { index++; expression(7, depth + 1) }
    else if (peek() === '(') { index++; expression(0, depth + 1); take(')') }
    else {
      const token = tokens[index]
      if (!token || !(token.kind === 'number' || token.kind === 'string' || ['true', 'false'].includes(token.text) || Object.hasOwn(VARIABLE_TYPES, token.text))) error('Use a literal, one of the five variable names, or a simple expression.')
      index++
    }
    while (Object.hasOwn(precedence, peek()) && precedence[peek()] >= minimum) {
      const next = precedence[peek()] + 1
      index++; expression(next, depth + 1)
    }
  }
  while (index < tokens.length) {
    const type = peek()
    if (['int', 'double', 'String', 'boolean'].includes(type)) {
      index++
      const name = peek()
      if (!Object.hasOwn(VARIABLE_TYPES, name)) error('Declare only avatarX, avatarY, avatarName, moveSpeed and isVisible in this activity.')
      if (Object.hasOwn(declarations, name)) error(`${name} has already been declared.`)
      declarations[name] = type; index++; take('='); expression(); take(';')
    } else if (peek() === 'System') {
      for (const part of ['System', '.', 'out', '.', 'println', '(']) take(part)
      const start = index
      if (peek() !== ')') expression()
      for (const token of tokens.slice(start, index)) if (token.kind === 'word' && Object.hasOwn(VARIABLE_TYPES, token.text)) reportedVariables.add(token.text)
      take(')'); take(';')
    } else error('This activity accepts variable declarations and System.out.println() inside main().')
  }
  return { declarations, reportedVariables: [...reportedVariables] }
}
