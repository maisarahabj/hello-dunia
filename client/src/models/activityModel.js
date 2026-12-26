import { displayCode } from '../../../shared/taskContent.mjs'
/**
 * Map public lesson content only; validation rules and answer keys are excluded.
 * taskSteps remains text, matching the database rather than assuming an array.
 */
export function mapActivity(row) {
  return {
    activityId: row.activity_id,
    levelId: row.level_id,
    prerequisiteActivityId: row.prerequisite_activity_id ?? null,
    title: row.title,
    phase: row.phase,
    activityType: row.activity_type,
    learnContent: row.learn_content ?? '',
    taskGoal: row.task_goal ?? '',
    taskSteps: row.task_steps ?? '',
    taskDesc: row.task_desc ?? '',
    taskStepsJson: row.task_steps_json ?? null,
    taskDescJson: row.task_desc_json ?? null,
    starterCode: row.activity_id === 'L8P2' ? displayCode(row.starter_code ?? '') : row.starter_code ?? '',
    gameConfig: row.game_config ?? {},
    sequenceNo: row.sequence_no,
    isActive: row.is_active === true,
  }
}
