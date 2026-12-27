import test from 'node:test'
import assert from 'node:assert/strict'
import { activitySnapshot, shareEditor, shareInteraction } from '../src/features/assist/activitySnapshot.js'
const root = { querySelectorAll: () => [] }
test('visible Phase 1 state is read only when assistance is submitted', () => {
  let reads = 0
  const clear = shareInteraction(() => { reads++; return { switchValue: false, displayedValue: 0 } })
  try {
    assert.equal(reads, 0)
    assert.deepEqual(JSON.parse(activitySnapshot(root).interaction), { switchValue: false, displayedValue: 0 })
    assert.equal(reads, 1)
  } finally { clear() }
  assert.deepEqual(activitySnapshot(root), {})
})
test('editor and visible interaction state can be captured together, with safe cleanup across activities', () => {
  const old = shareInteraction(() => ({ selectedCar: 'purple' }))
  const clear = shareInteraction(() => ({ values: ['cat', null] }))
  const editor = shareEditor(() => 'int value = 3;')
  old()
  try {
    const snapshot = activitySnapshot(root)
    assert.equal(snapshot.editorCode, 'int value = 3;')
    assert.deepEqual(JSON.parse(snapshot.interaction), { values: ['cat', null] })
  } finally { clear(); editor() }
  assert.deepEqual(activitySnapshot(root), {})
})
test('oversized source does not block conceptual questions or leak an unbounded context', () => {
  const clear = shareEditor(() => 'x'.repeat(16385))
  try { assert.deepEqual(activitySnapshot(root), {}) } finally { clear() }
})
