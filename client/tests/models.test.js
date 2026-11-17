import assert from 'node:assert/strict'
import test from 'node:test'
import { mapActivity } from '../src/models/activityModel.js'
import { mapLevel } from '../src/models/levelModel.js'
import { mapProfile } from '../src/models/profileModel.js'
import { mapProgress } from '../src/models/progressModel.js'
import { mapWorld } from '../src/models/worldModel.js'

test('activity models exclude answer keys and unexpected database fields', () => {
  const activity = mapActivity({
    activity_id: 'L1P1',
    validation_rules: { expectedOutput: 'secret answer' },
    internal_notes: 'private',
  })

  assert.equal(activity.activityId, 'L1P1')
  assert.ok(!Object.hasOwn(activity, 'validation_rules'))
  assert.ok(!Object.hasOwn(activity, 'validationRules'))
  assert.ok(!Object.hasOwn(activity, 'internal_notes'))
  assert.ok(!Object.hasOwn(activity, 'internalNotes'))
  assert.ok(!JSON.stringify(activity).includes('secret answer'))
})

test('lesson steps remain text and missing optional lesson content is usable', () => {
  const steps = '1. Run the program.\n2. Observe its output.'
  const activity = mapActivity({ task_steps: steps })

  assert.equal(activity.taskSteps, steps)
  assert.equal(activity.starterCode, '')
  assert.deepEqual(activity.gameConfig, {})
  assert.equal(activity.prerequisiteActivityId, null)
})

test('world, level, and activity availability requires a literal active flag', () => {
  for (const map of [mapWorld, mapLevel, mapActivity]) {
    for (const is_active of [undefined, null, false, 'true', 1]) {
      assert.equal(map({ is_active }).isActive, false)
    }
    assert.equal(map({ is_active: true }).isActive, true)
  }
})

test('scores normalize numeric strings without turning missing scores into zero', () => {
  assert.equal(mapProgress({ best_score: '87.5' }).bestScore, 87.5)
  assert.equal(mapProgress({ best_score: 0 }).bestScore, 0)
  assert.equal(mapProgress({ best_score: '0' }).bestScore, 0)
  assert.equal(mapProgress({ best_score: null }).bestScore, null)
  assert.equal(mapProgress({}).bestScore, null)
})

test('database level IDs remain global across worlds', () => {
  const level = mapLevel({ level_id: 'L5', world_id: 'W2', sequence_no: 1 })
  const activity = mapActivity({ activity_id: 'L5P1', level_id: 'L5' })

  assert.equal(level.levelId, 'L5')
  assert.equal(level.worldId, 'W2')
  assert.equal(activity.levelId, 'L5')
  assert.equal(activity.activityId, 'L5P1')
})

test('profile nullable avatars and ISO timestamps retain their database meaning', () => {
  const timestamp = '2026-11-17T09:04:03.787308+00:00'
  const profile = mapProfile({
    avatar_url: null,
    role: 'learner',
    created_at: timestamp,
    updated_at: timestamp,
  })

  assert.equal(profile.avatarUrl, null)
  assert.equal(profile.role, 'learner')
  assert.equal(profile.createdAt, timestamp)
  assert.equal(profile.updatedAt, timestamp)
})
