import test from 'node:test'
import assert from 'node:assert/strict'
import { taskStepCompletion, tracksTaskSteps } from '../src/features/learning/taskStepProgress.js'
const objectives = (...ids) => ids.map(id => ({ id, complete: true }))
const run = (completedSteps = [], extra = {}) => ({ outcome: 'success', compileOk: true, runtimeOk: true, gameState: {}, activityValidation: { completedSteps }, ...extra })
const counts = { L1P1: 5, L2P1: 4, L2P2: 14, L3P1: 5, L3P2: 5, L4P101: 4, L4P102: 5, L4P103: 4, L4P2: 3 }

test('L1–L4 badges start brown, restore all-green completion, and exclude the unused L1 second phase', () => {
  for (const [id, count] of Object.entries(counts)) {
    assert.equal(tracksTaskSteps(id), true)
    assert.deepEqual(taskStepCompletion(id, count), Array(count).fill(false), id)
    assert.deepEqual(taskStepCompletion(id, count, { completed: true }), Array(count).fill(true), id)
    assert.deepEqual(taskStepCompletion(id, count, { completed: true, execution: { outcome: 'runtime_error' } }), Array(count).fill(true), id)
  }
  assert.equal(tracksTaskSteps('L1P2'), false)
  assert.equal(tracksTaskSteps('L5P1'), true)
})
test('L1 progress uses actual successful output rather than editing code or a failed run', () => {
  const first = run([], { gameState: null, activityValidation: { nonemptyLineCount: 1 } })
  assert.deepEqual(taskStepCompletion('L1P1', 5, { execution: first }), [true, true, false, true, false])
  assert.deepEqual(taskStepCompletion('L1P1', 5, { execution: { ...first, outcome: 'runtime_error', runtimeOk: false } }), Array(5).fill(false))
})
test('L2 matching and coding steps reflect verified matches and individual declaration checks', () => {
  assert.deepEqual(taskStepCompletion('L2P1', 4, { objectives: objectives('int') }), [true, false, false, false])
  assert.deepEqual(taskStepCompletion('L2P2', 14, { execution: run(['avatarX', 'avatarName']) }), [true, true, true, false, false, false, true, true, false, false, false, false, true, false])
  assert.deepEqual(taskStepCompletion('L2P2', 14, { execution: run(['avatarX'], { gameState: null }) }), Array(14).fill(false))
})
test('both L3 phases map saved mission IDs to the matching numbered steps', () => {
  assert.deepEqual(taskStepCompletion('L3P1', 5, { objectives: objectives('decimal_to_float', 'truncation_not_rounding') }), [false, true, false, true, false])
  assert.deepEqual(taskStepCompletion('L3P2', 5, { objectives: objectives('double_to_int', 'double_to_float') }), [true, false, true, false, false])
})
test('L4 supports arithmetic, comparison, logical and coding progress without marking unrelated steps', () => {
  assert.deepEqual(taskStepCompletion('L4P101', 4, { objectives: objectives('basic_calculations') }), [true, true, false, false])
  assert.deepEqual(taskStepCompletion('L4P102', 5, { evidence: [{ type: 'comparison', operator: '<' }] }), [true, false, false, false, false])
  assert.deepEqual(taskStepCompletion('L4P102', 5, { objectives: objectives('check_equality') }), [true, false, true, false, false])
  assert.deepEqual(taskStepCompletion('L4P103', 4, { objectives: objectives('explore_or') }), [false, true, false, false])
  assert.deepEqual(taskStepCompletion('L4P2', 3, { execution: run(['newHealth']) }), [true, false, true])
})
test('existing L7 and L8 mission badges retain their previous behaviour', () => {
  assert.deepEqual(taskStepCompletion('L7P2', 3, { completedSteps: ['while'] }), [false, true, false])
  assert.deepEqual(taskStepCompletion('L8P2', 3, { completedSteps: ['fill', 'replace'] }), [true, true, false])
})


test('L2P2 final console check waits for all five verified declared and printed variables', () => {
  const names = ['avatarX', 'avatarY', 'avatarName', 'moveSpeed', 'isVisible']
  assert.deepEqual(taskStepCompletion('L2P2', 14, { execution: run(names) }), Array(14).fill(true))
  assert.equal(taskStepCompletion('L2P2', 14, { execution: run(names.slice(0, 4)) })[13], false)
})


const world2Counts = { L5P1: 4, L5P2: 2, L6P101: 5, L6P102: 6, L6P2: 3, L6P202: 4, L7P1: 5, L7P2: 3, L8P1: 5, L8P2: 3 }
test('every World 2 phase starts brown and restores all green after saved completion', () => {
  for (const [id, count] of Object.entries(world2Counts)) {
    assert.equal(tracksTaskSteps(id), true, id)
    assert.deepEqual(taskStepCompletion(id, count), Array(count).fill(false), id)
    assert.deepEqual(taskStepCompletion(id, count, { completed: true }), Array(count).fill(true), id)
    assert.deepEqual(taskStepCompletion(id, count, { completed: true, execution: { outcome: 'runtime_error' } }), Array(count).fill(true), id)
  }
})
test('World 2 visual task numbers reflect saved objective progress', () => {
  assert.deepEqual(taskStepCompletion('L5P1', 4, { objectives: objectives('true') }), [true, true, false, false])
  assert.deepEqual(taskStepCompletion('L6P101', 5, { objectives: objectives('default_branch') }), [false, true, true, false, false])
  assert.deepEqual(taskStepCompletion('L6P102', 6, { objectives: objectives('matching_cases') }), [true, true, true, false, false, false])
  assert.deepEqual(taskStepCompletion('L7P1', 5, { objectives: objectives('for', 'do_while_initially_false') }), [true, true, false, true, false])
  assert.deepEqual(taskStepCompletion('L8P1', 5, { objectives: objectives('fill', 'replace') }), [true, false, true, false, false])
})
test('movement and firing task numbers require tested objectives rather than successful Java alone', () => {
  for (const id of ['L6P2', 'L6P202', 'L7P2']) {
    assert.deepEqual(taskStepCompletion(id, world2Counts[id], { execution: run(['move_left', 'move_right', 'jump', 'test_default', 'for', 'while', 'do_while']) }), Array(world2Counts[id]).fill(false), id)
  }
  assert.deepEqual(taskStepCompletion('L6P2', 3, { objectives: objectives('move_right') }), [false, true, false])
  assert.deepEqual(taskStepCompletion('L6P202', 4, { objectives: objectives('move_left', 'test_default') }), [true, false, false, true])
  assert.deepEqual(taskStepCompletion('L7P2', 3, { objectives: objectives('while') }), [false, true, false])
})
test('Boolean coding steps distinguish an executed program from a correct equipment result', () => {
  assert.deepEqual(taskStepCompletion('L5P2', 2, { execution: run() }), [false, true])
  assert.deepEqual(taskStepCompletion('L5P2', 2, { execution: run([], { activityValidation: { passed: true } }) }), [true, true])
  assert.deepEqual(taskStepCompletion('L5P2', 2, { execution: run([], { outcome: 'runtime_error', runtimeOk: false, activityValidation: { passed: true } }) }), [false, false])
})
