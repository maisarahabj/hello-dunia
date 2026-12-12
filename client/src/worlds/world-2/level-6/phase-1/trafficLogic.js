export const COLOURS = ['orange', 'white', 'red', 'green', 'purple', 'pink', 'blue', 'yellow']
export const BRANCHES = ['blue', 'green', 'yellow', 'other']

export function evaluateCar(colour, config) {
  if (!COLOURS.includes(colour)) throw new Error('Choose an available car colour.')
  const order = config.routing.evaluation_order
  if (order.length !== 4 || order.some((rule, i) => rule.lane !== BRANCHES[i]) || order.slice(0, 3).some((rule, i) => rule.colour !== BRANCHES[i])) throw new Error('Unsupported traffic routing configuration.')
  let matched = false
  const states = order.map(rule => {
    if (matched) return 'skipped'
    if (rule.keyword === 'else') { matched = true; return 'executed' }
    if (colour === rule.colour) { matched = true; return 'true' }
    return 'false'
  })
  const index = states.findIndex(state => state === 'true' || state === 'executed')
  return { colour, branch: order[index].lane, output: order[index].output, states, index }
}

export function creditArrival(previous, result, arrived) {
  if (!arrived || !COLOURS.includes(result?.colour) || !BRANCHES.includes(result?.branch)) return previous
  if ((['blue', 'green', 'yellow'].includes(result.colour) ? result.colour : 'other') !== result.branch) return previous
  return previous.some(item => item.branch === result.branch) ? previous : [...previous, result]
}

// Measured on isometric_board_new.png (3086 × 2593), displayed at 851 × 715.
export const FAILED_CHECK_PAUSE = 1500
export const BOARD = { width: 851, height: 715, top: 42 }
const point = (x, y) => [x * 851 / 3086, 42 + y * 851 / 3086]
const start = point(1545, 1062), junction = point(1810, 1470)
const yellowJunction = point(2200, 1690), endpoint = point(1040, 1840)
const entry = [start, point(1810, 1210), point(2010, 1350), junction]
const checkpoints = [
  { approach: [point(1390, 1295), point(1300, 1345)], retreat: [point(1390, 1295), junction], enter: [point(1150, 1380), point(960, 1485), point(650, 1675), endpoint] },
  { approach: [point(1740, 1510)], retreat: [junction], enter: [point(1540, 1585), point(1340, 1690), endpoint] },
  { approach: [yellowJunction, point(2120, 1735)], retreat: [yellowJunction], enter: [point(1940, 1790), point(1740, 1910), point(1410, 2070), endpoint] },
  { approach: [point(2570, 1900), point(2440, 1970)], retreat: [], enter: [point(2300, 2000), point(2100, 2120), point(1670, 2320), point(920, 1960), endpoint] },
]

export function trafficPlan(result) {
  const steps = entry.map(point => ({ kind: 'move', point }))
  for (let index = 0; index <= result.index; index++) {
    const checkpoint = checkpoints[index]
    steps.push(...checkpoint.approach.map(point => ({ kind: 'move', point })))
    steps.push({ kind: 'check', index, branch: BRANCHES[index], state: result.states[index], duration: FAILED_CHECK_PAUSE })
    const points = index === result.index ? checkpoint.enter : checkpoint.retreat
    steps.push(...points.map(point => ({ kind: 'move', point })))
  }
  steps.push({ kind: 'arrived' })
  return steps
}

// Filenames were checked against the actual bumper/front in both source images.
export function carFacing(from, to) {
  return to[0] < from[0] ? 'left' : 'right'
}
export const ROUTES = Object.fromEntries(BRANCHES.map((branch, index) => [branch,
  trafficPlan({ index, states: BRANCHES.map((_, i) => i < index ? 'false' : i === index ? index === 3 ? 'executed' : 'true' : 'skipped') }).filter(step => step.kind === 'move').map(step => step.point),
]))
