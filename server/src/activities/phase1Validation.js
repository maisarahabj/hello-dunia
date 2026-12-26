// Validation consumes learner inputs, never a browser-provided completion flag.
// Visual event arrival is client reported; arithmetic, routing and objectives are
// independently recomputed here. Genuine Java outcomes only enter via the runner.
import { evaluateOperatorEvidence } from '../../../shared/operatorsContract.mjs'
import { evaluateLogicEvidence } from '../../../shared/logicActivities.mjs'

const record = value => value && typeof value === 'object' && !Array.isArray(value)
const unique = events => [...new Map(events.map(event => [JSON.stringify(event), event])).values()]
export function parseConfiguration(value) {
  if (typeof value === 'string') { try { value = JSON.parse(value) } catch { throw new Error('Invalid activity configuration.') } }
  if (!record(value)) throw new Error('Missing activity configuration.')
  return value
}

export function evaluateVisualEvidence(activity, events) {
  const config = parseConfiguration(activity.game_config)
  const rules = parseConfiguration(activity.validation_rules)
  if (!Array.isArray(events) || events.length > 2000 || events.some(event => !record(event))) throw new Error('Invalid interaction evidence.')
  if (['L4P101', 'L4P102', 'L4P103'].includes(activity.activity_id)) return evaluateOperatorEvidence(activity.activity_id, config, rules, events)
  if (['L5P1', 'L6P101', 'L6P102', 'L7P1', 'L8P1'].includes(activity.activity_id)) return evaluateLogicEvidence(activity.activity_id, config, rules, events)
  if (activity.activity_id === 'L2P1') {
    const placements = {}
    const accepted = []
    for (const event of events) {
      if (event.kind !== 'type_match') continue
      const token = config.tokens?.find(token => token.id === event.tokenId)
      const slot = config.slots?.find(slot => slot.id === event.slotId)
      if (!token || !slot || token.java_type !== slot.id) continue
      placements[slot.id] = token.id
      accepted.push({ kind: 'type_match', tokenId: token.id, slotId: slot.id })
    }
    const objectives = (rules.required_matches ?? []).map(match => ({ id: match.slot_id, label: match.slot_id, complete: placements[match.slot_id] === match.token_id }))
    return { complete: objectives.length > 0 && objectives.every(item => item.complete), objectives, validEvidence: unique(accepted) }
  }
  if (activity.activity_id === 'L3P1') {
    const credits = new Map(), accepted = []
    const missions = rules.required_missions ?? []
    for (const event of events) {
      if (event.kind !== 'conversion' || typeof event.input !== 'string' || !['int', 'float', 'double'].includes(event.target)) continue
      const text = event.input.trim()
      const places = config.input?.max_decimal_places ?? 2
      if (text.length > 32 || !new RegExp(`^\\d+(?:\\.\\d{1,${places}})?$`).test(text)) continue
      const value = Number(text), fraction = value - Math.trunc(value)
      if (!Number.isFinite(value) || value < config.input.min || value > config.input.max) continue
      const source = text.includes('.') ? 'double' : 'int'
      accepted.push({ kind: 'conversion', input: text.replace(/^0+(?=\d)/, ''), target: event.target })
      const mission = missions.find(m => !credits.has(m.id) && m.source_type === source && m.target_type === event.target && (!m.require_nonzero_fraction || fraction > 0) && (m.fraction_min_inclusive == null || fraction >= m.fraction_min_inclusive - 1e-9) && (!m.require_distinct_input_from || (credits.has(m.require_distinct_input_from) && credits.get(m.require_distinct_input_from) !== value)))
      if (mission) credits.set(mission.id, value)
    }
    const objectives = missions.map(m => ({ id: m.id, label: m.label || m.id.replaceAll('_', ' '), complete: credits.has(m.id) }))
    return { complete: objectives.length > 0 && objectives.every(item => item.complete), objectives, validEvidence: unique(accepted) }
  }
  throw new Error('This visual activity is not implemented.')
}
