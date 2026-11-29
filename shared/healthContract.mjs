export const HEALTH_MISSIONS = [
  { id: 'double_to_int', sourceType: 'double', targetType: 'int', original: 60.5, result: 60, cast: 'int', label: '60.5 → int' },
  { id: 'truncation_not_rounding', sourceType: 'double', targetType: 'int', original: 60.9, result: 60, cast: 'int', label: '60.9 → int' },
  { id: 'double_to_float', sourceType: 'double', targetType: 'float', original: 45.5, result: 45.5, cast: 'float', label: '45.5 → float' },
  { id: 'int_to_double', sourceType: 'int', targetType: 'double', original: 75, result: 75, cast: null, label: '75 → double' },
]

export function recordHealthMission(missions, validation) {
  if (validation?.passed !== true || !HEALTH_MISSIONS.some(mission => mission.id === validation.missionId)) return missions
  return missions.includes(validation.missionId) ? missions : [...missions, validation.missionId]
}

export function healthMissionsComplete(missions) {
  return HEALTH_MISSIONS.every(mission => missions.includes(mission.id))
}

export function validateHealthState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state) || Object.keys(state).sort().join(',') !== 'health,originalHealth,sourceType,targetType') throw new Error('The Java runner returned an invalid health state.')
  for (const key of ['originalHealth', 'health']) if (typeof state[key] !== 'number' || !Number.isFinite(state[key]) || state[key] < 0 || state[key] > 100) throw new Error('Use health values between 0 and 100.')
  for (const key of ['sourceType', 'targetType']) if (!['int', 'float', 'double'].includes(state[key])) throw new Error('The Java runner did not verify the health data types.')
  return { originalHealth: state.originalHealth, health: state.health, sourceType: state.sourceType, targetType: state.targetType }
}

export function heartFill(health, index) {
  return Math.max(0, Math.min(1, health / 10 - index))
}
