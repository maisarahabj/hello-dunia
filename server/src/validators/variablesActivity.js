import { VARIABLE_TYPES } from '../../../shared/variablesContract.mjs'

const targets = { avatarX: 80, avatarY: 240, avatarName: 'Hello Dunia', moveSpeed: 3.5, isVisible: true }

// Concept validation is separate from execution and render-safety checks.
// This result does not persist progress or authorize any database write.
export function validateVariablesActivity(gameState, declarations, reportedVariables = Object.keys(VARIABLE_TYPES)) {
  const checks = Object.entries(targets).map(([name, expected]) => ({
    name,
    printed: reportedVariables.includes(name),
    expectedType: VARIABLE_TYPES[name],
    actualType: declarations[name],
    expectedValue: expected,
    actualValue: gameState?.[name] ?? null,
    typeMatches: declarations[name] === VARIABLE_TYPES[name],
    valueMatches: Boolean(gameState) && (name === 'moveSpeed' ? Math.abs(gameState[name] - expected) <= 0.000001 : gameState[name] === expected),
  }))
  const wrong = checks.filter(check => !check.typeMatches || !check.valueMatches || !check.printed)
  return { passed: wrong.length === 0, checks, messages: wrong.map(check => !check.printed && check.typeMatches && check.valueMatches ? `Print ${check.name} using System.out.println() as shown in Your Task.` : check.typeMatches ? `${check.name} does not match Your Task yet. Review its value.` : `Review the data type you chose for ${check.name}.`) }
}
