import test from 'node:test'
import assert from 'node:assert/strict'
import { questionError, validateReview, compatibleAnswers } from '../../shared/reviewContract.mjs'
import { reminderWindow, REMINDER_INTERVAL as interval, REMINDER_DURATION as duration } from '../src/features/review/reminderClock.js'
const form = { sections: [{ id: 'a', items: [{ id: '1', type: 'text', required: true }, { id: '2', type: 'choice', options: ['Good', 'N/A'], required: true }] }, { id: 'b', items: [{ id: '3', type: 'checkbox', options: ['A','B'], required: false }, { id: '4', type: 'scale', lower: 1, upper: 5, required: true }] }] }
test('reminder first appears at six minutes, floats for fifteen seconds and keeps phase across route remounts', () => {
  assert.equal(reminderWindow(0, 0).visible, false)
  assert.equal(reminderWindow(0, interval - 1).visible, false)
  assert.deepEqual(reminderWindow(0, interval), { visible: true, next: duration })
  assert.equal(reminderWindow(0, interval + duration - 1).visible, true)
  assert.equal(reminderWindow(0, interval + duration).visible, false)
  assert.equal(reminderWindow(0, 2 * interval).visible, true)
  assert.equal(reminderWindow(1000, interval + 1001).next, duration - 1)
})
test('required fields are validated per section, configured N/A is accepted and scale values remain numeric', () => {
  assert.deepEqual(Object.keys(validateReview(form, {}, 'a')), ['1','2'])
  assert.deepEqual(validateReview(form, { 1: 'Useful', 2: 'N/A' }, 'a'), {})
  assert.ok(questionError(form.sections[1].items[1], '3'))
  assert.equal(questionError(form.sections[1].items[1], 3), '')
  assert.ok(questionError(form.sections[1].items[0], ['A','A']))
  assert.ok(questionError(form.sections[1].items[0], ['Unknown']))
})
test('schema changes retain compatible answers by stable ID, excluding removed options and changed types', () => {
  assert.deepEqual(compatibleAnswers(form, { 1: 'Saved', 2: 'Removed', 3: ['A'], 4: 3, 999: 'deleted' }, { 1: 'text', 2: 'choice', 3: 'checkbox', 4: 'text' }), { 1: 'Saved', 3: ['A'] })
})
