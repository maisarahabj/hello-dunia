import assert from 'node:assert/strict'
import test from 'node:test'
import { facingDirection, floorDestination, TILES } from '../src/game/homepage/movement.js'
import { canOpenActivity, worldProgress } from '../src/features/progress/dashboardProgress.js'

test('movement chooses the correct texture in all eight screen directions', () => {
  for (const [x, y, expected] of [[1, 0, 'right'], [1, 1, 'frontRight'], [0, 1, 'front'], [-1, 1, 'frontLeft'], [-1, 0, 'left'], [-1, -1, 'backLeft'], [0, -1, 'back'], [1, -1, 'backRight']]) {
    assert.equal(facingDirection(x, y), expected)
  }
})

test('walls and flowers cannot become destinations; valid floor clicks snap to tiles', () => {
  for (const [x, y] of [[0, 0], [388, 250], [20, 550], [740, 550], [388, 740]]) assert.equal(floorDestination(x, y), null)
  const target = floorDestination(382, 608)
  assert.ok(TILES.includes(target))
  for (const tile of TILES) assert.deepEqual(floorDestination(tile.x, tile.y), tile)
})

test('synthetic completion never makes an inactive activity playable', () => {
  const summary = worldProgress('W2', [{ worldId: 'W2', levelId: 'L5', isActive: true }],
    [{ activity_id: 'L5P1', level_id: 'L5', is_active: false }],
    [{ activityId: 'L5P1', status: 'completed' }])
  assert.equal(summary.completed, 1)
  assert.equal(summary.available, false)
  assert.equal(summary.status, 'COMPLETED')
  assert.equal(summary.levels[0].available, false)
})

test('a level needs every phase completed and new learners can open the first lesson', () => {
  const levels = [{ worldId: 'W1', levelId: 'L1', isActive: true }]
  const activities = [1, 2].map(phase => ({ activity_id: `L1P${phase}`, level_id: 'L1', is_active: true }))
  const progress = [{ activityId: 'L1P1', status: 'completed' }, { activityId: 'L1P2', status: 'unlocked' }]
  assert.equal(worldProgress('W1', levels, activities, progress).completed, 0)
  assert.equal(worldProgress('W1', levels, activities, progress).available, true)
  assert.equal(worldProgress('W1', levels, activities, []).available, true)
})

test('an active released phase becomes available when its stored prerequisite is complete', () => {
  const activity = { activity_id: 'L3P1', prerequisite_activity_id: 'L2P2', is_active: true }
  const progress = [{ activityId: 'L2P2', status: 'completed' }, { activityId: 'L3P1', status: 'locked' }]
  assert.equal(canOpenActivity(activity, progress), true)
  assert.equal(canOpenActivity({ ...activity, is_active: false }, progress), false)
  assert.equal(canOpenActivity(activity, []), false)
})


test('L1 completion ignores its inactive legacy second phase', () => {
  const levels = [{ worldId: 'W1', levelId: 'L1', isActive: true }]
  const activities = [
    { activity_id: 'L1P1', level_id: 'L1', is_active: true },
    { activity_id: 'L1P2', level_id: 'L1', is_active: false },
  ]
  for (const legacy of [[], [{ activityId: 'L1P2', status: 'unlocked' }], [{ activityId: 'L1P2', status: 'locked' }]]) {
    const summary = worldProgress('W1', levels, activities, [{ activityId: 'L1P1', status: 'completed' }, ...legacy])
    assert.equal(summary.completed, 1)
    assert.equal(summary.levels[0].completed, true)
    assert.equal(summary.status, 'COMPLETED')
  }
  assert.equal(worldProgress('W1', levels, activities, [{ activityId: 'L1P1', status: 'unlocked' }]).completed, 0)
  assert.equal(canOpenActivity(activities[1], [{ activityId: 'L1P1', status: 'completed' }]), false)
})

test('an inactive unfinished phase does not block completion while active phases remain required', () => {
  const levels = [{ worldId: 'W1', levelId: 'L2', isActive: true }]
  const activities = [
    { activity_id: 'L2P1', level_id: 'L2', is_active: true },
    { activity_id: 'L2P2', level_id: 'L2', is_active: true },
    { activity_id: 'L2OLD', level_id: 'L2', is_active: false },
  ]
  assert.equal(worldProgress('W1', levels, activities, [{ activityId: 'L2P1', status: 'completed' }]).completed, 0)
  assert.equal(worldProgress('W1', levels, activities, ['L2P1', 'L2P2'].map(activityId => ({ activityId, status: 'completed' }))).completed, 1)
  assert.equal(worldProgress('W1', levels, activities.map(activity => ({ ...activity, is_active: false })), []).completed, 0)
})


test('new learners can open only the released first lesson without stored progress', () => {
  assert.equal(canOpenActivity({ activity_id: 'L1P1', is_active: true, prerequisite_activity_id: null }, []), true)
  assert.equal(canOpenActivity({ activity_id: 'L1P1', is_active: false, prerequisite_activity_id: null }, []), false)
  assert.equal(canOpenActivity({ activity_id: 'L2P1', is_active: true, prerequisite_activity_id: 'L1P1' }, []), false)
})
