import test from 'node:test'
import assert from 'node:assert/strict'
import { completionProgress, PUBLIC_CURRICULUM, resumeActivity } from '../src/features/learning/homepageProgress.js'
const levels = [{ levelId: 'L1' }, { levelId: 'L2' }, { levelId: 'L5' }]
const activities = [
  { activity_id: 'L1P1', level_id: 'L1', phase: 1, is_active: true, prerequisite_activity_id: null },
  { activity_id: 'L1P2', level_id: 'L1', phase: 2, is_active: false, prerequisite_activity_id: 'L1P1' },
  { activity_id: 'L2P1', level_id: 'L2', phase: 1, is_active: true, prerequisite_activity_id: 'L1P1' },
  { activity_id: 'L2P2', level_id: 'L2', phase: 2, is_active: true, prerequisite_activity_id: 'L2P1' },
  { activity_id: 'L5P2', level_id: 'L5', phase: 2, is_active: true, prerequisite_activity_id: 'L2P2' },
]
const finished = (...ids) => ids.map(activityId => ({ activityId, status: 'completed' }))
test('public homepage copy contains no sample learner identity or invented progress', () => {
  assert.equal(PUBLIC_CURRICULUM.profile, null)
  assert.deepEqual(PUBLIC_CURRICULUM.progress, [])
  assert.equal(PUBLIC_CURRICULUM.worlds.length, 3)
})
test('completion counts released activities once, including zero progress for a new learner', () => {
  assert.deepEqual(completionProgress({ activities, progress: [...finished('L1P1', 'L1P1', 'L1P2'), { activityId: 'L2P1', status: 'unlocked' }] }), { completed: 1, total: 4 })
  assert.deepEqual(completionProgress({ activities }), { completed: 0, total: 4 })
})
test('Continue Learning returns the last attempted available activity, even when it is complete', () => {
  const progress = finished('L1P1', 'L2P1', 'L2P2')
  assert.equal(resumeActivity({ activities, levels, progress, lastAttempt: { activityId: 'L5P2' } }), 'L5P2')
  assert.equal(resumeActivity({ activities, levels, progress, lastAttempt: { activityId: 'L1P1' } }), 'L1P1')
})
test('Continue Learning falls back to the most recently opened available activity for visual learners', () => {
  const progress = [...finished('L1P1'), { activityId: 'L2P1', status: 'unlocked', lastAccessedAt: '2026-12-27T12:00:00Z' }]
  assert.equal(resumeActivity({ activities, levels, progress }), 'L2P1')
})
test('inactive, unknown and locked attempts never become Continue Learning destinations', () => {
  for (const id of ['L1P2', 'L99P1', 'L5P2']) assert.equal(resumeActivity({ activities, levels, progress: [], lastAttempt: { activityId: id } }), 'L1P1')
})
test('new learners start at L1P1 while unavailable curricula do not invent a route', () => {
  assert.equal(resumeActivity({ activities, levels }), 'L1P1')
  assert.equal(resumeActivity({ activities: activities.map(activity => ({ ...activity, is_active: false })) }), null)
})
