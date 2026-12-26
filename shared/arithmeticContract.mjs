// L4P2 presentation rules. Task targets come from the activity's validation_rules.
const clamp = (value, max) => Math.max(0, Math.min(max, value))
const number = (value, fallback) => Number.isFinite(value) ? value : fallback

export function statsHud(gameConfig) {
  const hud = gameConfig?.hud ?? {}
  return {
    health: number(hud.initial_health, 0), coins: number(hud.initial_coins, 0),
    heartCount: number(hud.heart_count, 10), maxCoins: 10,
  }
}

export const statsHeartFill = (health, index) => clamp(health - index, 1)
export const visibleCoins = (coins, maxCoins = 10) => clamp(Math.round(coins), maxCoins)

export function formatStat(value) {
  return Math.abs(value) >= 1e7 ? value.toExponential(2) : String(Number(value.toFixed(2)))
}

// Presentation safety, not grading: experiments may use any other valid stats.
export function validateStatsState(state) {
  const keys = ['health', 'coins', 'newHealth', 'newCoins']
  if (!state || typeof state !== 'object' || Array.isArray(state) || Object.keys(state).length !== 4 || keys.some(key => typeof state[key] !== 'number')) throw new Error('The Java runner returned invalid player stats.')
  if (keys.some(key => !Number.isFinite(state[key]))) throw new Error('newHealth must be a normal number. Check for a division by zero.')
  for (const key of ['newHealth', 'newCoins']) if (state[key] < 0) throw new Error(`${key} is ${formatStat(state[key])}, but a player cannot have negative ${key === 'newHealth' ? 'health' : 'coins'}. Try a different calculation.`)
  if (!Number.isInteger(state.newCoins)) throw new Error('newCoins must be a whole number.')
  return Object.fromEntries(keys.map(key => [key, state[key]]))
}
