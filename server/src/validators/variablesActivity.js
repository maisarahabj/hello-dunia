import { VARIABLE_TYPES } from '../../../shared/variablesContract.mjs'

const targets = { avatarX: 80, avatarY: 240, avatarName: 'Hello Dunia', moveSpeed: 3.5, isVisible: true }

// Concept validation is separate from execution and render-safety checks.
// This result does not persist progress or authorize any database write.
export function validateVariablesActivity(gameState, declarations) {
  const checks = Object.entries(targets).map(([name, expected]) => ({
    name,
    expectedType: VARIABLE_TYPES[name],
    actualType: declarations[name],
    expectedValue: expected,
    actualValue: gameState?.[name] ?? null,
    typeMatches: declarations[name] === VARIABLE_TYPES[name],
    valueMatches: Boolean(gameState) && (name === 'moveSpeed' ? Math.abs(gameState[name] - expected) <= 0.000001 : gameState[name] === expected),
  }))
  return { passed: checks.every(check => check.typeMatches && check.valueMatches), checks }
}
