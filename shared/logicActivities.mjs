/** Deterministic Java teaching models shared by the visual client and trusted progress API. */
export function conditionalResult(colour, config) {
  if (!config?.input?.available_car_colours?.includes(colour)) throw new Error('Choose an available car colour.')
  const order = config?.routing?.evaluation_order
  if (!Array.isArray(order) || !order.length) throw new Error('This activity is missing its branch configuration.')
  let found = false
  const states = order.map(branch => {
    if (found) return 'skipped'
    if (branch.keyword === 'else') { found = true; return 'executed' }
    if (branch.colour === colour) { found = true; return 'true' }
    return 'false'
  })
  const index = states.findIndex(state => state === 'true' || state === 'executed')
  if (index < 0) throw new Error('No branch is configured for this selection.')
  return { colour, branch: order[index].lane, output: order[index].output, index, states }
}

export function switchResult(value, config) {
  if (!config?.input?.available_values?.includes(value)) throw new Error('Choose an available value.')
  const order = config?.routing?.evaluation_order
  if (!Array.isArray(order) || !config.routing.default) throw new Error('This activity is missing its switch configuration.')
  const match = order.findIndex(item => item.value === value)
  const branch = match < 0 ? config.routing.default : order[match]
  return { value, index: match < 0 ? order.length : match, matched: match >= 0, branch: branch.lane, output: branch.output }
}

export function javaCondition(left, operator, right) {
  switch (operator) {
    case '<': return left < right
    case '<=': return left <= right
    case '>': return left > right
    case '>=': return left >= right
    case '==': return left === right
    case '!=': return left !== right
    default: throw new Error('Choose a configured comparison operator.')
  }
}

/** Opening L7 setup: the condition starts true so the first Play shows shots. */
export const LOOP_DEFAULTS = Object.freeze({ start: 0, operator: '<', target: 5, update: '++' })

export function loopPlan(event, config) {
  const { loopType, start, target, operator, update } = event ?? {}
  const input = config?.input
  if (!input?.loop_types?.includes(loopType) || !input?.comparison_operators?.includes(operator) || !input?.updates?.includes(update)) throw new Error('Choose a loop type, comparison and update.')
  const startRange = input.start_goal, targetRange = input.target
  if (!Number.isInteger(start) || start < startRange.min || start > startRange.max || !Number.isInteger(target) || target < targetRange.min || target > targetRange.max) throw new Error(`Start and target must be whole numbers from ${startRange.min} to ${startRange.max}.`)
  const max = Math.min(config?.execution?.max_iterations ?? 10, 10)
  const delta = update === '++' ? 1 : -1
  const initialCondition = javaCondition(start, operator, target)
  const shots = []
  let goals = start
  while (loopType === 'do_while' && shots.length === 0 || javaCondition(goals, operator, target)) {
    if (shots.length >= max) throw new Error(`This loop would exceed ${max} attempts. Change the comparison or update so the loop can stop.`)
    const before = goals
    goals += delta
    shots.push({ before, goals, attempts: shots.length + 1, conditionAfter: javaCondition(goals, operator, target) })
  }
  return { ...event, initialCondition, shots, iterations: shots.length, finalGoals: goals, naturallyTerminated: true }
}

export function arrayAction(values, action, index, value, config) {
  const capacity = config?.array?.capacity
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100 || values.length !== capacity) throw new Error('The array configuration is unavailable.')
  if (values.some(item => item !== null && !config.input.animals.includes(item))) throw new Error('The array contains an unsupported value.')
  // Clearing empties the slots; objectives already earned are kept.
  if (action === 'clear') return { kind: 'array', action, index: null, value: null, previousValue: null, values: values.map(() => null) }
  const next = [...values]
  if (action === 'fill') {
    if (!config.input.animals.includes(value)) throw new Error('Select an available animal.')
    index = values.indexOf(null)
    if (index < 0) throw new Error('The array is full. Use REPLACE ANIMAL to change a value.')
    next[index] = value
  } else {
    if (!Number.isInteger(index) || index < 0 || index >= capacity) throw new Error(`Enter a whole index from 0 to ${capacity - 1}.`)
    if (values[index] === null) throw new Error('That slot is empty. Fill it with an animal first.')
    if (action === 'replace') {
      if (!config.input.animals.includes(value)) throw new Error('Select an available replacement animal.')
      next[index] = value
    } else if (action !== 'find') throw new Error('Choose a supported array action.')
  }
  return { kind: 'array', action, index, value: next[index], previousValue: values[index], values: next }
}

/** Only completed learner events arrive here; invalid or repeated evidence cannot add credit. */
export function evaluateLogicEvidence(activityId, config, rules, events = []) {
  const validEvidence = [], seen = new Set(), credits = new Set()
  const objectives = []
  let values = Array.from({ length: config?.array?.capacity ?? 0 }, () => null)
  for (const event of events.slice(0, 1000)) {
    try {
      let canonical, key
      if (activityId === 'L5P1') {
        if (event?.kind !== 'boolean' || typeof event.value !== 'boolean') continue
        canonical = { kind: 'boolean', value: event.value }; key = String(event.value); credits.add(key)
      } else if (activityId === 'L6P101') {
        if (event?.kind !== 'conditional') continue
        const result = conditionalResult(event.colour, config)
        canonical = { kind: 'conditional', colour: event.colour }; key = result.branch; credits.add(key)
      } else if (activityId === 'L6P102') {
        if (event?.kind !== 'switch') continue
        const result = switchResult(event.value, config)
        canonical = { kind: 'switch', value: event.value }; key = result.matched ? result.branch : 'default'; credits.add(key)
      } else if (activityId === 'L7P1') {
        if (event?.kind !== 'loop') continue
        const plan = loopPlan(event, config)
        canonical = { kind: 'loop', loopType: event.loopType, start: event.start, target: event.target, operator: event.operator, update: event.update }
        key = JSON.stringify(canonical)
        for (const mission of rules.required_missions ?? []) {
          if (mission.loop_type === plan.loopType && plan.iterations >= mission.min_iterations && (mission.initial_condition === undefined || mission.initial_condition === plan.initialCondition)) credits.add(mission.id)
        }
      } else if (activityId === 'L8P1') {
        if (event?.kind !== 'array') continue
        const result = arrayAction(values, event.action, event.index, event.value, config)
        if (!Array.isArray(event.values) || JSON.stringify(result.values) !== JSON.stringify(event.values) || event.index !== result.index) continue
        canonical = result; values = result.values; key = JSON.stringify(result)
        if (values.every(value => value !== null)) credits.add('fill')
        if (result.action === 'find') credits.add('find')
        if (result.action === 'replace' && result.value !== result.previousValue) credits.add('replace')
      } else throw new Error('Unsupported visual activity.')
      if (activityId === 'L8P1' || !seen.has(key)) { seen.add(key); validEvidence.push(canonical) }
    } catch { /* Invalid evidence never awards progress. */ }
  }
  if (activityId === 'L5P1') for (const value of rules.required_states ?? []) objectives.push({ id: String(value), label: String(value), complete: credits.has(String(value)) })
  else if (activityId === 'L6P101') {
    if (rules.required_missions) for (const mission of rules.required_missions) objectives.push({ id: mission.id, label: mission.id === 'matching_branches' ? 'Explore a matching branch' : 'Explore default', complete: mission.id === 'matching_branches' ? [...credits].filter(x => x !== 'other').length >= mission.min_distinct_matching_branches : credits.has('other') })
    else for (const branch of rules.required_branches ?? []) objectives.push({ id: branch, label: branch, complete: credits.has(branch) })
  }
  else if (activityId === 'L6P102') for (const mission of rules.required_missions ?? []) objectives.push({ id: mission.id, label: mission.id === 'matching_cases' ? `Explore ${mission.min_distinct_matching_cases === 1 ? 'a matching case' : `${mission.min_distinct_matching_cases} matching cases`}` : 'Explore default', complete: mission.id === 'matching_cases' ? [...credits].filter(x => x !== 'default').length >= mission.min_distinct_matching_cases : credits.has('default') })
  else for (const mission of rules.required_missions ?? []) objectives.push({ id: mission.id, label: mission.id, complete: credits.has(mission.id) })
  return { complete: objectives.length > 0 && objectives.every(x => x.complete), objectives, validEvidence, values }
}
