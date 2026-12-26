// Coordinates measured on switch_bg.png, displayed at 800 × 628.
export const SWITCH_BOARD = { width: 800, height: 628 }
export const SWITCH_START = [335, 248]
export const SWITCH_END = [465, 550]
export const SWITCH_CHECKS = [[301, 310], [367, 342], [433, 375], [498, 408], [562, 440]]

export function switchPlan(result, config) {
  if (config.routing.evaluation_order.length !== 4 || result.index < 0 || result.index > 4) throw new Error('Unsupported switch routing configuration.')
  const steps = [SWITCH_START, [273, 286]].map(point => ({ kind: 'move', point }))
  for (let index = 0; index <= result.index; index++) {
    const junction = SWITCH_CHECKS[index]
    steps.push({ kind: 'move', point: junction })
    steps.push({ kind: 'check', index, branch: index === 4 ? 'default' : config.routing.evaluation_order[index].value, state: index === result.index ? 'true' : 'false', duration: 1500 })
  }
  const [x, y] = SWITCH_CHECKS[result.index]
  steps.push(...[[x - 31, y + 16], [x - 64, y + 32], [x - 96, y + 48], [x - 158, y + 80], [x - 99, y + 113], SWITCH_END].map(point => ({ kind: 'move', point })))
  steps.push({ kind: 'arrived' })
  return steps
}
