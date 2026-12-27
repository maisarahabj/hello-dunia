import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { levelResumeActivity, LEVEL_PRESENTATION } from '../src/features/learning/worldLevelPresentation.js'

const level = { levelId: 'L6', worldId: 'W2', isActive: true }
const activities = ['L6P101', 'L6P102', 'L6P2', 'L6P202'].map((id, index, ids) => ({ activity_id: id, level_id: 'L6', phase: index < 2 ? 1 : 2, is_active: true, prerequisite_activity_id: ids[index - 1] ?? 'L5P2' }))
const complete = id => ({ activityId: id, status: 'completed' })
const data = { worlds: [{ worldId: 'W2', isActive: true }], levels: [level], activities, progress: [complete('L5P2')] }

test('newly released conditional Phase 2 activities are valid resume destinations', () => {
  const progress = [...data.progress, ...activities.slice(0, 3).map(a => complete(a.activity_id))]
  assert.equal(levelResumeActivity({ ...data, progress, lastAttempt: { activityId: 'L6P202' } }, level), 'L6P202')
})
test('resume stays in the chosen level and respects prerequisites', () => {
  assert.equal(levelResumeActivity({ ...data, lastAttempt: { activityId: 'L8P2' } }, level), 'L6P101')
  assert.equal(levelResumeActivity({ ...data, progress: [], lastAttempt: { activityId: 'L6P202' } }, level), null)
})
test('recent visual activity access is used when there is no matching execution attempt', () => {
  const progress = [...data.progress, complete('L6P101'), { activityId: 'L6P102', status: 'unlocked', lastAccessedAt: '2026-12-27T12:00:00Z' }]
  assert.equal(levelResumeActivity({ ...data, progress }, level), 'L6P102')
})
test('inactive worlds, levels and phases remain unavailable even with saved completions', () => {
  assert.equal(levelResumeActivity({ ...data, worlds: [{ worldId: 'W2', isActive: false }] }, level), null)
  assert.equal(levelResumeActivity(data, { ...level, isActive: false }), null)
  assert.equal(levelResumeActivity({ ...data, activities: activities.map(a => ({ ...a, is_active: false })), progress: activities.map(a => complete(a.activity_id)) }, level), null)
})
test('completed levels can be revisited without resetting progress', () => {
  const progress = [...data.progress, ...activities.map(a => complete(a.activity_id))]
  const before = structuredClone(progress)
  assert.equal(levelResumeActivity({ ...data, progress, lastAttempt: { activityId: 'L6P2' } }, level), 'L6P2')
  assert.deepEqual(progress, before)
})
test('every released preview uses a supplied nonempty asset; L1 has one phase and W3 has none', () => {
  assert.equal(LEVEL_PRESENTATION.L1.previews.length, 1)
  for (let n = 1; n <= 12; n++) {
    const files = LEVEL_PRESENTATION[`L${n}`].previews
    if (n > 8) assert.deepEqual(files, [])
    for (const filename of files) {
      const path = new URL(`../public/assets/worlds/world-shared/choosing-levels/${filename}`, import.meta.url)
      assert.ok(existsSync(path), filename)
      assert.ok(statSync(path).size > 0, filename)
    }
  }
})
