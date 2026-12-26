// Presentation of existing verified results only: this never awards lesson credit.
const tracked = new Set(['L1P1', 'L2P1', 'L2P2', 'L3P1', 'L3P2', 'L4P101', 'L4P102', 'L4P103', 'L4P2', 'L5P1', 'L5P2', 'L6P101', 'L6P102', 'L6P2', 'L6P202', 'L7P1', 'L7P2', 'L8P1', 'L8P2'])
const missionSteps = {
  // Each declaration/print pair follows its verified variable result.
  L2P2: ['avatarX', 'avatarX', 'avatarX', 'avatarY', 'avatarY', 'avatarY', 'avatarName', 'avatarName', 'moveSpeed', 'moveSpeed', 'isVisible', 'isVisible', 'successful_run', 'all_variables'],
  L3P1: ['widen_int_to_double', 'decimal_to_float', 'decimal_to_int', 'truncation_not_rounding'],
  L3P2: ['double_to_int', 'truncation_not_rounding', 'double_to_float', 'int_to_double'],
  L4P101: ['arithmetic_started', 'basic_calculations', 'order_of_operations'],
  L4P102: ['comparison_started', 'compare_values', 'check_equality', 'inclusive_comparisons'],
  L4P103: ['explore_and', 'explore_or', 'explore_not'],
  L4P2: ['newHealth', 'newCoins', 'successful_run'],
  L5P1: ['true', 'true', 'false', 'both_boolean_states'],
  L5P2: ['equip_player', 'successful_run'],
  L6P101: ['matching_branches', 'decision_observed', 'default_branch', 'both_decisions'],
  L6P102: ['matching_cases', 'decision_observed', 'decision_observed', 'default_case', 'both_decisions'],
  L6P2: ['move_left', 'move_right', 'jump'],
  L6P202: ['move_left', 'move_right', 'jump', 'test_default'],
  L7P1: ['for', 'for', 'while', 'do_while_initially_false', 'all_loops'],
  L7P2: ['for', 'while', 'do_while'],
  L8P1: ['fill', 'find', 'replace'],
  L8P2: ['fill', 'replace', 'access'],
}
// Java validates these programs, but credit requires observed canvas playback.
const observedActivities = new Set(['L6P2', 'L6P202', 'L7P2'])
export const tracksTaskSteps = activityId => tracked.has(activityId)

export function taskStepCompletion(activityId, count, { completed = false, completedSteps = [], objectives = [], evidence = [], execution = null } = {}) {
  if (tracked.has(activityId) && completed) return Array(count).fill(true)
  const done = new Set([...completedSteps, ...objectives.filter(item => item.complete === true).map(item => item.id)])
  const successful = execution?.outcome === 'success' && execution.compileOk === true && execution.runtimeOk === true
  if (tracked.has(activityId) && successful && execution.gameState) {
    done.add('successful_run')
    if (!observedActivities.has(activityId)) {
      for (const id of execution.activityValidation?.completedSteps ?? []) done.add(id)
    }
  }
  if (activityId === 'L5P1' && done.has('true') && done.has('false')) done.add('both_boolean_states')
  if (activityId === 'L5P2' && successful && execution.gameState && execution.activityValidation?.passed === true) done.add('equip_player')
  if (['L6P101', 'L6P102'].includes(activityId)) {
    const matching = activityId === 'L6P101' ? 'matching_branches' : 'matching_cases'
    const fallback = activityId === 'L6P101' ? 'default_branch' : 'default_case'
    if (done.has(matching) || done.has(fallback)) done.add('decision_observed')
    if (done.has(matching) && done.has(fallback)) done.add('both_decisions')
  }
  if (activityId === 'L7P1' && ['for', 'while', 'do_while_initially_false'].every(id => done.has(id))) done.add('all_loops')
  if (activityId === 'L2P2' && ['avatarX', 'avatarY', 'avatarName', 'moveSpeed', 'isVisible'].every(id => done.has(id))) done.add('all_variables')
  if (activityId === 'L1P1') {
    const lines = successful ? execution.activityValidation?.nonemptyLineCount ?? 0 : 0
    return Array.from({ length: count }, (_, index) => [lines > 0, lines > 0, lines >= 2, lines > 0, false][index] === true)
  }
  if (activityId === 'L2P1') {
    // The remaining instructions cover all matches/retries, not individual types.
    const matched = objectives.some(item => item.complete === true)
    return Array.from({ length: count }, (_, index) => index === 0 && matched)
  }
  if (activityId === 'L4P101') {
    if (evidence.some(event => event.type === 'arithmetic') || done.has('basic_calculations') || done.has('order_of_operations')) done.add('arithmetic_started')
  }
  if (activityId === 'L4P102') {
    if (evidence.some(event => event.type === 'comparison') || objectives.some(item => item.complete === true)) done.add('comparison_started')
  }
  return Array.from({ length: count }, (_, index) => done.has(missionSteps[activityId]?.[index]))
}
