import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptedMessage, addBubble, advanceBubbles, lessonText, lessonSteps } from '../src/worlds/world-1/level-1/phase-1/phase1Logic.js'

test('accepted PRINT messages are trimmed, nonempty, and limited to 20 characters', () => {
  assert.equal(acceptedMessage('   '), null)
  assert.equal(acceptedMessage(''), null)
  assert.equal(acceptedMessage('a'.repeat(21)), null)
  assert.equal(acceptedMessage('a'.repeat(20)), 'a'.repeat(20))
  assert.equal(acceptedMessage(' hello '), 'hello')
  assert.equal(acceptedMessage('<b>hello</b>'), '<b>hello</b>')
})

test('rapid prints raise the previous bubble and retain only the two newest', () => {
  let bubbles = addBubble([], { id: 1, text: 'same' }, 0)
  bubbles = addBubble(bubbles, { id: 2, text: 'same' }, 100)
  assert.equal(bubbles.length, 2)
  assert.equal(bubbles[0].rises, 1)
  assert.equal(bubbles[1].rises, 0)
  bubbles = addBubble(bubbles, { id: 3, text: 'third' }, 200)
  assert.deepEqual(bubbles.map(bubble => bubble.id), [2, 3])
})

test('each bubble has its own three-second schedule; printing does not reset older timers', () => {
  const first = addBubble([], { id: 1, text: 'one' }, 0)
  const pair = addBubble(first, { id: 2, text: 'two' }, 1000)
  assert.equal(advanceBubbles(pair, 2999), pair)
  const atThree = advanceBubbles(pair, 3000)
  assert.deepEqual(atThree.map(bubble => bubble.rises), [2, 0])
  assert.deepEqual(advanceBubbles(atThree, 4000).map(bubble => bubble.rises), [2, 1])
})

test('a single bubble vanishes on its fourth timed rise, including after a delayed frame', () => {
  const bubbles = addBubble([], { id: 1, text: 'hello' }, 0)
  assert.equal(advanceBubbles(bubbles, 11999)[0].rises, 3)
  assert.deepEqual(advanceBubbles(bubbles, 12000), [])
  assert.deepEqual(advanceBubbles(bubbles, 60000), [])
})

test('a new print can trigger an older bubble’s fourth and final rise', () => {
  const old = advanceBubbles(addBubble([], { id: 1, text: 'old' }, 0), 9000)
  assert.deepEqual(addBubble(old, { id: 2, text: 'new' }, 9100).map(bubble => bubble.id), [2])
})

test('stored literal newline escapes and existing newlines format without double numbering', () => {
  assert.equal(lessonText('Input\\n\\nOutput'), 'Input\n\nOutput')
  assert.deepEqual(lessonSteps('1. Type a message.\\n2. Press PRINT.\n\n3) Observe the bubble.'), ['Type a message.', 'Press PRINT.', 'Observe the bubble.'])
})
