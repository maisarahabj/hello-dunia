// A deliberately small Java numeric-expression language. No JS source is evaluated.
const TYPES = ['int', 'float', 'double']
const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 }
const COMPARISONS = ['<', '>', '==', '!=', '<=', '>=']
const LOGICAL = ['&&', '||', '!']

function tokenize(expression, dataType) {
  if (typeof expression !== 'string' || !expression.trim() || expression.length > 240) throw new Error('Enter a mathematical expression of 1–240 characters.')
  const source = expression.replace(/[xX×]/g, '*').replace(/÷/g, '/')
  const tokens = []
  let position = 0
  while (position < source.length) {
    if (/\s/.test(source[position])) { position++; continue }
    const remaining = source.slice(position)
    const number = remaining.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[fFdD]?/)
    if (number) {
      const raw = number[0]
      if (dataType === 'int' && /[.eEfFdD]/.test(raw)) throw new Error('int accepts whole-number operands. Choose float or double for decimal values.')
      if (dataType !== 'float' && /[fF]$/.test(raw)) throw new Error('An f suffix is for float operands. Choose float or remove the suffix.')
      if (dataType !== 'double' && /[dD]$/.test(raw)) throw new Error('A d suffix is for double operands. Choose double or remove the suffix.')
      const value = Number(raw.replace(/[fFdD]$/, ''))
      if (!Number.isFinite(value)) throw new Error('This numerical literal is outside the selected data type’s range.')
      if (dataType === 'float' && (!Number.isFinite(Math.fround(value)) || (value !== 0 && Math.fround(value) === 0))) throw new Error('This literal is outside the float range. Try a smaller value or choose double.')
      tokens.push({ kind: 'number', raw, value })
      position += raw.length
    } else if ('+-*/%()'.includes(source[position])) {
      tokens.push({ kind: source[position++] })
    } else throw new Error('Use numbers, +, -, *, /, %, and parentheses only.')
    if (tokens.length > 120) throw new Error('Use a shorter expression.')
  }
  return tokens
}

function parse(expression, dataType) {
  const tokens = tokenize(expression, dataType)
  let cursor = 0
  function primary() {
    const token = tokens[cursor++]
    if (!token) throw new Error('Finish the expression with a number or closing parenthesis.')
    if (token.kind === '+' || token.kind === '-') {
      // Java permits 2147483648 only as the literal operand of unary minus.
      if (dataType === 'int' && token.kind === '-' && tokens[cursor]?.kind === 'number' && BigInt(tokens[cursor].raw) === 2147483648n) {
        cursor++
        return { kind: 'number', value: -2147483648, text: '-2147483648' }
      }
      return { kind: 'unary', operator: token.kind, value: primary() }
    }
    if (token.kind === '(') {
      const value = binary(0)
      if (tokens[cursor++]?.kind !== ')') throw new Error('Every opening parenthesis needs a closing parenthesis.')
      return { kind: 'group', value }
    }
    if (token.kind !== 'number') throw new Error('Place a number before this operator.')
    if (dataType === 'int' && BigInt(token.raw) > 2147483647n) throw new Error('int operands must be between -2147483648 and 2147483647.')
    return { kind: 'number', value: token.value, text: String(token.value) }
  }
  function binary(minimum) {
    let left = primary()
    while (cursor < tokens.length && PRECEDENCE[tokens[cursor].kind] > minimum) {
      const operator = tokens[cursor++].kind
      const right = binary(PRECEDENCE[operator])
      left = { kind: 'binary', operator, left, right }
    }
    return left
  }
  const tree = binary(0)
  if (cursor !== tokens.length) throw new Error('Separate numbers with an operator and check your parentheses.')
  return tree
}

function evaluateTree(tree, dataType, details) {
  const round = value => dataType === 'int' ? Number(BigInt.asIntN(32, value)) : dataType === 'float' ? Math.fround(value) : value
  if (tree.kind === 'number') return dataType === 'float' ? Math.fround(tree.value) : tree.value
  if (tree.kind === 'group') return evaluateTree(tree.value, dataType, details)
  if (tree.kind === 'unary') {
    const value = evaluateTree(tree.value, dataType, details)
    return tree.operator === '+' ? value : round(dataType === 'int' ? -BigInt(value) : -value)
  }
  const left = evaluateTree(tree.left, dataType, details)
  const right = evaluateTree(tree.right, dataType, details)
  const operator = tree.operator
  details.operators.add(operator)
  if (operator === '/') details.divisions.push({ left, right, fractional: right !== 0 && Number.isInteger(left) && Number.isInteger(right) && left % right !== 0 })
  if (dataType === 'int') {
    if ((operator === '/' || operator === '%') && right === 0) throw new Error('Java int division and remainder by zero cause ArithmeticException. Change the divisor.')
    const a = BigInt(left), b = BigInt(right)
    const value = operator === '+' ? a + b : operator === '-' ? a - b : operator === '*' ? a * b : operator === '/' ? a / b : a % b
    return round(value)
  }
  return round(operator === '+' ? left + right : operator === '-' ? left - right : operator === '*' ? left * right : operator === '/' ? left / right : left % right)
}

function signature(tree) {
  if (tree.kind === 'group') return signature(tree.value)
  if (tree.kind === 'number') return tree.text
  if (tree.kind === 'unary') return `(${tree.operator}${signature(tree.value)})`
  return `(${signature(tree.left)}${tree.operator}${signature(tree.right)})`
}

function javaSource(tree, dataType) {
  if (tree.kind === 'group') return `(${javaSource(tree.value, dataType)})`
  if (tree.kind === 'number') {
    if (dataType === 'int') return tree.text
    const literal = /[.eE]/.test(tree.text) ? tree.text : `${tree.text}.0`
    return dataType === 'float' ? `${literal}f` : literal
  }
  if (tree.kind === 'unary') return `${tree.operator}(${javaSource(tree.value, dataType)})`
  return `${javaSource(tree.left, dataType)} ${tree.operator} ${javaSource(tree.right, dataType)}`
}

export function formatJavaNumber(value, dataType) {
  if (Number.isNaN(value)) return 'NaN'
  if (value === Infinity) return 'Infinity'
  if (value === -Infinity) return '-Infinity'
  if (dataType === 'int') return String(value)
  if (Object.is(value, -0)) return '-0.0'
  let displayValue = value
  if (dataType === 'float') {
    for (let precision = 1; precision <= 9; precision++) {
      const candidate = Number(value.toPrecision(precision))
      if (Object.is(Math.fround(candidate), value)) { displayValue = candidate; break }
    }
  }
  const magnitude = Math.abs(displayValue)
  if (magnitude !== 0 && (magnitude < 0.001 || magnitude >= 10000000)) {
    const [mantissa, exponent] = displayValue.toExponential().split('e')
    return `${mantissa.includes('.') ? mantissa : `${mantissa}.0`}E${Number(exponent)}`
  }
  const text = String(displayValue)
  return text.includes('.') ? text : `${text}.0`
}

export function evaluateArithmetic(expression, dataType = 'int') {
  if (!TYPES.includes(dataType)) throw new Error('Choose int, float, or double.')
  const tree = parse(expression, dataType)
  const details = { operators: new Set(), divisions: [] }
  const value = evaluateTree(tree, dataType, details)
  let changesOrder = false
  if (/[()]/.test(expression)) {
    try { changesOrder = signature(tree) !== signature(parse(expression.replace(/[()]/g, ''), dataType)) } catch { /* Removing meaningful grouping may make a unary expression invalid. */ }
  }
  return {
    value, dataType, formatted: formatJavaNumber(value, dataType),
    expression: javaSource(tree, dataType), normalizedExpression: signature(tree),
    operators: [...details.operators], finite: Number.isFinite(value),
    divisions: details.divisions,
    mixedPrecedence: !/[()]/.test(expression) && [...details.operators].some(op => PRECEDENCE[op] === 1) && [...details.operators].some(op => PRECEDENCE[op] === 2),
    changesOrder,
  }
}

export function evaluateComparison(operator, left, right) {
  if (!COMPARISONS.includes(operator) || typeof left !== 'number' || typeof right !== 'number' || !Number.isFinite(left) || !Number.isFinite(right)) throw new Error('Choose a supported comparison operator and valid operands.')
  return operator === '<' ? left < right : operator === '>' ? left > right : operator === '==' ? left === right : operator === '!=' ? left !== right : operator === '<=' ? left <= right : left >= right
}

export function evaluateLogical(operator, a, b) {
  if (!LOGICAL.includes(operator) || typeof a !== 'boolean' || (operator !== '!' && typeof b !== 'boolean')) throw new Error('Logical operators need Boolean switches.')
  return operator === '!' ? !a : operator === '&&' ? a && b : a || b
}

/** Recompute evidence from permitted inputs. Never trust a browser result or score. */
export function evaluateOperatorEvidence(activityId, config, rules, events) {
  if (!Array.isArray(events) || events.length > 500) throw new Error('Invalid operator exploration evidence.')
  const validEvidence = [], evaluated = [], seen = new Set()
  for (const event of events) {
    if (!event || typeof event !== 'object') throw new Error('Invalid operator interaction.')
    let key, raw, result
    if (activityId === 'L4P101' && event.type === 'arithmetic') {
      if (!(config.ui?.data_types ?? TYPES).includes(event.dataType)) throw new Error('This data type is not configured.')
      result = evaluateArithmetic(event.expression, event.dataType)
      if (!result.finite) continue
      raw = { type: 'arithmetic', expression: event.expression.trim(), dataType: event.dataType }
      // Equal numerical trees can still teach different evidence: redundant
      // grouping must not consume a later genuinely unparenthesized example.
      key = `${event.dataType}:${result.normalizedExpression}:${result.mixedPrecedence}:${result.changesOrder}`
    } else if (activityId === 'L4P102' && event.type === 'comparison') {
      if (!(config.ui?.operator_buttons ?? COMPARISONS).includes(event.operator)) throw new Error('This comparison is not configured.')
      result = evaluateComparison(event.operator, config.input?.left_value, config.input?.right_value)
      raw = { type: 'comparison', operator: event.operator }
      key = event.operator
    } else if (activityId === 'L4P103' && event.type === 'logical') {
      if (!(config.ui?.operator_buttons ?? LOGICAL).includes(event.operator)) throw new Error('This logical operator is not configured.')
      result = evaluateLogical(event.operator, event.a, event.b)
      raw = { type: 'logical', operator: event.operator, a: event.a, ...(event.operator === '!' ? {} : { b: event.b }) }
      key = `${event.operator}:${event.a}:${event.operator === '!' ? '' : event.b}`
    } else throw new Error('This interaction does not belong to the selected activity.')
    if (seen.has(key)) continue
    seen.add(key); validEvidence.push(raw); evaluated.push({ raw, result })
  }
  const missions = rules?.required_missions
  if (!Array.isArray(missions) || missions.length === 0) throw new Error('This activity’s learning objectives are unavailable.')
  const objectives = missions.map(mission => {
    let complete = false
    if (activityId === 'L4P101') {
      const operators = new Set(evaluated.flatMap(item => item.result.operators))
      const required = (mission.required_operators ?? [])[mission.require_all === false ? 'some' : 'every'](op => operators.has(op))
      if (mission.division_comparison) {
        complete = required && evaluated.some(({ raw, result }) => raw.dataType === 'int' && result.divisions.some(d => d.fractional) && evaluated.some(item => item.raw.dataType !== 'int' && item.result.normalizedExpression === result.normalizedExpression && item.result.value !== result.value))
      } else if (mission.required_evidence) {
        complete = mission.required_evidence.every(kind => evaluated.some(item => kind === 'mixed_precedence_expression_without_parentheses' ? item.result.mixedPrecedence : kind === 'parenthesized_expression_that_changes_evaluation_order' ? item.result.changesOrder : false))
      } else complete = required
    } else if (activityId === 'L4P102') complete = (mission.required_operators ?? []).every(op => validEvidence.some(event => event.operator === op))
    else if (activityId === 'L4P103') complete = (mission.required_inputs ?? []).every(inputs => validEvidence.some(event => event.operator === mission.operator && event.a === inputs[0] && (mission.operator === '!' || event.b === inputs[1])))
    return { id: mission.id, label: mission.label ?? mission.id, complete }
  })
  return { complete: objectives.every(item => item.complete), objectives, validEvidence }
}
