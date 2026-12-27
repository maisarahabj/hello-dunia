// Private, derived from validation rules. Used only to check replies; it is
// never part of the AI context, so the model cannot repeat what it never saw.
const strings = value => Array.isArray(value) ? value.filter(item => typeof item === 'string') : []
export const plainName = name => name.toLowerCase().replaceAll('_', '')

export function answerProfile(activity, rules, config) {
  const names = new Set(); const values = new Set(); const shapes = []
  for (const match of (activity.starter_code ?? '').matchAll(/\b(?:int|long|float|double|boolean|char|String)\s+([A-Za-z_$][\w$]*)\s*=/g)) names.add(plainName(match[1]))
  const keep = value => { if (typeof value === 'number') values.add(String(value)); else if (typeof value === 'string') values.add(value.toLowerCase()) }
  for (const item of rules.required_variables ?? []) { names.add(plainName(item.name)); keep(item.expected_value) }
  for (const item of rules.source_check?.required_declarations ?? []) {
    names.add(plainName(item.name)); keep(item.expected)
    if (typeof item.initializer_references === 'string') names.add(plainName(item.initializer_references))
    if (typeof item.operator === 'string') shapes.push(item.operator)
  }
  if (rules.source_check?.target_variable) names.add(plainName(rules.source_check.target_variable))
  if (rules.source_check?.source_variable) names.add(plainName(rules.source_check.source_variable))
  for (const item of activity.activity_type === 'code' ? rules.required_missions ?? [] : []) {
    keep(item.original)
    for (const name of Object.keys(item.expected_effective_values ?? {})) names.add(plainName(name))
    for (const name of Object.keys(item.expected_relative_change ?? {})) names.add(plainName(name))
  }
  if(rules.kind==='java_item_array'){
    for(const item of rules.source_check?.required_variables??[])names.add(plainName(item.name))
    for(const item of rules.array_validation?.allowed_values??[])if(item)keep(item)
  }
  const input = config.input ?? {}
  return {
    isCode: activity.activity_type === 'code',
    names: [...names], values: [...values], operatorShapes: [...new Set(shapes)],
    printLimit: rules.kind === 'java_stdout_min_nonempty_lines' ? 1 : null,
    itemArray: rules.kind === 'java_item_array',
    ammoLoop: rules.kind === 'java_ammo_loop_sequence',
    switchCases: rules.kind === 'java_switch_avatar_movement' ? strings(rules.source_check?.require_explicit_case_labels) : [],
    pairs: (rules.required_matches ?? []).flatMap(match => {
      const token = config.tokens?.find(item => item.id === match.token_id)
      return token && typeof token.value !== 'boolean' ? [{ label: String(token.value).toLowerCase(), type: match.slot_id.toLowerCase() }] : []
    }),
    choices: [...strings(input.available_car_colours), ...strings(input.available_values), ...strings(input.animals)].map(item => item.toLowerCase()),
  }
}
