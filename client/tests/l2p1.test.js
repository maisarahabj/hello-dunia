import test from 'node:test'
import assert from 'node:assert/strict'
import { matchingSpec, placeToken, slotAtPoint, SLOT_LAYOUT, TOKEN_LAYOUT } from '../src/worlds/world-1/level-2/phase-1/phase1Logic.js'

const spec = matchingSpec({
  tokens: [
    { id: 'whole_number', label: '50', java_type: 'int' },
    { id: 'decimal_number', label: '3.14', java_type: 'double' },
    { id: 'text', label: '"Dunia"', java_type: 'String' },
    { id: 'truth_value', label: 'true', java_type: 'boolean' },
  ],
  slots: ['int', 'double', 'String', 'boolean'].map(id => ({ id, label: id })),
})

test('incorrect and outside drops preserve all matches and remain retryable', () => {
  const start = placeToken(spec, {}, 'decimal_number', 'double').placements
  const wrong = placeToken(spec, start, 'whole_number', 'String')
  assert.equal(wrong.accepted, false); assert.equal(wrong.reason, 'wrong-type'); assert.deepEqual(wrong.placements, start)
  const outside = placeToken(spec, start, 'whole_number', null)
  assert.equal(outside.reason, 'outside'); assert.deepEqual(outside.placements, start)
  const retry = placeToken(spec, start, 'whole_number', 'int')
  assert.equal(retry.accepted, true); assert.equal(retry.placements.int, 'whole_number'); assert.equal(retry.complete, false)
  assert.equal(start.int, undefined)
})

test('this exercise uses exact displayed types rather than Java widening conversion', () => {
  assert.equal(placeToken(spec, {}, 'whole_number', 'double').accepted, false)
  assert.equal(placeToken(spec, {}, 'text', 'String').accepted, true)
})

test('only all four unique correct placements complete the current attempt', () => {
  let placements = {}
  spec.tokens.forEach((token, index) => {
    const result = placeToken(spec, placements, token.id, token.javaType)
    assert.equal(result.accepted, true)
    assert.equal(result.complete, index === 3)
    placements = result.placements
  })
  const repeat = placeToken(spec, placements, 'whole_number', 'int')
  assert.equal(repeat.accepted, false); assert.equal(repeat.reason, 'already-placed'); assert.deepEqual(repeat.placements, placements)
  assert.equal(placeToken(spec, {}, 'unknown', 'int').accepted, false)
  assert.equal(placeToken(spec, { int: 'already-filled' }, 'whole_number', 'int').reason, 'occupied')
})

test('slot hit areas are distinct and block starting positions are outside the board', () => {
  for (const [id, slot] of Object.entries(SLOT_LAYOUT)) assert.equal(slotAtPoint(slot.x, slot.y), id)
  for (const layout of Object.values(TOKEN_LAYOUT)) assert.equal(slotAtPoint(layout.x + layout.width / 2, layout.y + layout.height / 2), null)
  for (const point of [[0, 0], [774, 650], [240, 400], [NaN, NaN]]) assert.equal(slotAtPoint(...point), null)
})

test('invalid or duplicate curriculum blocks cannot silently enable completion', () => {
  assert.throws(() => matchingSpec({ tokens: [], slots: [] }))
  assert.throws(() => matchingSpec({ tokens: Array(4).fill({ id: 'same', java_type: 'int' }), slots: spec.slots }))
})
