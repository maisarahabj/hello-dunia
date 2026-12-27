import test from 'node:test'
import assert from 'node:assert/strict'
import { blockClipboard } from '../src/app/copyProtection.js'

const blocked = (type, target = { tagName: 'TEXTAREA' }, extra = {}) => {
  let prevented = false, stopped = false
  blockClipboard({ type, target, ...extra, preventDefault() { prevented = true }, stopImmediatePropagation() { stopped = true } })
  assert.equal(prevented, stopped)
  return prevented
}

test('copy, cut, paste and right click are blocked for learners', () => {
  for (const type of ['copy', 'cut', 'paste', 'contextmenu']) assert.equal(blocked(type), true, type)
  for (const inputType of ['insertFromPaste', 'insertFromDrop']) assert.equal(blocked('beforeinput', undefined, { inputType }), true)
})
test('typing stays available and sign-in boxes still accept pasted credentials', () => {
  assert.equal(blocked('beforeinput', undefined, { inputType: 'insertText' }), false)
  for (const type of ['email', 'password']) assert.equal(blocked('paste', { tagName: 'INPUT', type }), false)
  assert.equal(blocked('paste', { tagName: 'INPUT', type: 'text' }), true)
})
