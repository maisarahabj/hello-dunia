// A narrow interface for React -> Phaser event communication.
// Later: define validated event types before using these in activities.
export const GAME_EVENTS = Object.freeze({
  ACTIVITY_RESET: 'activity:reset',
  INPUT_CHANGED: 'input:changed',
  EXECUTION_RESULT: 'execution:result',
})
