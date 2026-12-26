import { parseConfiguration } from '../activities/phase1Validation.js'
import { usesOriginal } from '../activities/arithmeticSource.js'

// Combines source analysis with values reported by the real Java run. Messages
// say what to review, never the expected value, operator or expression.
export function validateArithmeticActivity(activity, parsed, state) {
  const rules = parseConfiguration(activity.validation_rules)
  const hud = parseConfiguration(activity.game_config).hud ?? {}
  const required = rules.source_check?.required_declarations ?? []
  const tolerance = rules.numeric_tolerance ?? 1e-6
  const checks = []
  const add = (kind, name, message) => checks.push({ kind, name, message })
  for (const [name, type, initial] of [['health', 'double', hud.initial_health], ['coins', 'int', hud.initial_coins]]) {
    if (parsed.declarations[name].type !== type || Math.abs(state[name] - initial) > tolerance || parsed.assignments.some(item => item.name === name)) add('original', name, `The starting value of ${name} was changed. Review which variable should hold your result.`)
  }
  for (const rule of required) {
    const { name, type, expected, operator, initializer_references: original } = rule
    if (parsed.declarations[name].type !== type) { add('type', name, `Review the data type you chose for ${name}.`); continue }
    if (parsed.assignments.some(item => item.name === name)) add('reassigned', name, `${name} is changed after it is created. Review where its value should come from.`)
    else if (!usesOriginal(parsed, name, original, operator)) add('source', name, `Review how you are using arithmetic operators to update ${name}. Its value should come from the player's current stats.`)
    if (!(Math.abs(state[name] - expected) <= tolerance)) add('value', name, `${name} does not match Your Task yet. Review your calculation.`)
  }
  const passed = required.length > 0 && checks.length === 0
  // One message per variable is enough: origin matters before the exact value.
  const first = checks.filter((check, index) => check.kind !== 'value' || checks[index - 1]?.name !== check.name)
  return { passed, checks, messages: passed ? ['Try other numbers, operators and parentheses.'] : first.map(check => check.message) }
}
