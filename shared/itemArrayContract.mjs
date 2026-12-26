export const ITEM_MISSIONS = ['fill', 'replace', 'access']
export const ITEM_VALUES = ['heart', 'weapon', 'coin', '']
export function validateItemArrayState(value) {
  if (value?.kind !== 'item_array' || !Array.isArray(value.items) || value.items.length < 1 || value.items.length > 5 || value.items.some(item => typeof item !== 'string' || !ITEM_VALUES.includes(item))) throw new Error('Invalid item array payload')
  return { kind: 'item_array', items: [...value.items] }
}
export function validateItems(items, rules, completed = false) {
  const limits = completed ? rules.free_exploration : { minimum_length: rules.array_validation.required_length, maximum_length: rules.array_validation.required_length }
  if (!Array.isArray(items) || items.length < limits.minimum_length || items.length > limits.maximum_length) throw new Error(completed ? `Use between ${limits.minimum_length} and ${limits.maximum_length} item slots.` : `Use exactly ${rules.array_validation.required_length} item slots for these objectives.`)
  for (const item of items) {
    if (item === null) throw new Error('An item cannot be null. Use an empty string for an empty slot.')
    if (!rules.array_validation.allowed_values.includes(item)) throw new Error(`${JSON.stringify(item)} is not an available game item. Use heart, weapon, coin or an empty string.`)
  }
  return validateItemArrayState({ kind: 'item_array', items })
}
// Collection changes game statistics only; the executed array remains intact.
export class ItemArrayGame {
  constructor(config) { this.config = config; this.items = [...config.array.initial_values]; this.reset() }
  apply(state) { this.items = validateItemArrayState(state).items; this.reset() }
  reset() { const hud = this.config.hud; this.health = hud.initial_health; this.coins = hud.initial_coins; this.ammo = hud.initial_ammo; this.collected = new Set() }
  fire() { if (this.ammo <= 0) return false; this.ammo -= this.config.firing.ammo_decrease_per_bullet; return true }
  collect(index) {
    const item = this.items[index], pickup = this.config.pickups[item]
    if (!pickup || !item || this.collected.has(index)) return false
    this.collected.add(index)
    if (item === 'heart') this.health = Math.min(pickup.cap, this.health + pickup.health_delta)
    if (item === 'weapon') this.ammo = Math.min(pickup.cap, this.ammo + pickup.ammo_delta)
    if (item === 'coin') this.coins += pickup.coins_delta
    return true
  }
}
