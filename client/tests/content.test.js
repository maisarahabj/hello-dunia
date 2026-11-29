import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { normalizeContent } from '../src/features/learning/contentBlocks.js'
import { mapActivity } from '../src/models/activityModel.js'

test('all six workbook lessons keep every valid block and its original order through the activity model', () => {
  const lessons = JSON.parse(readFileSync(new URL('../../supabase/review/workbook-activities.json', import.meta.url), 'utf8'))
  const types = new Set()
  for (const lesson of lessons) {
    const content = mapActivity(lesson).learnContent
    assert.deepEqual(normalizeContent(content), lesson.learn_content)
    assert.deepEqual(normalizeContent(JSON.stringify(content)), lesson.learn_content)
    content.forEach(block => types.add(block.type))
  }
  assert.equal(types.size, 8)
})

test('legacy lessons, malformed JSON, blanks and unexpected database values are safe', () => {
  assert.deepEqual(normalizeContent('First\\n\\nSecond'), [{ type: 'paragraph', text: 'First' }, { type: 'paragraph', text: 'Second' }])
  assert.deepEqual(normalizeContent('[broken'), [{ type: 'paragraph', text: '[broken' }])
  for (const value of [null, undefined, '', '   ', {}, 5]) assert.deepEqual(normalizeContent(value), [])
})

test('malformed blocks cannot crash React or introduce markup; valid neighbors survive', () => {
  const good = { type: 'paragraph', text: '<script>alert(1)</script>' }
  assert.deepEqual(normalizeContent([
    null, 3, {}, { type: 'unknown', text: 'unknown' },
    { type: 'paragraph', text: {} }, { type: 'code', code: [] },
    { type: 'table', headers: ['Header'], rows: [{ bad: true }] },
    { type: 'example', code: 'int x = 1;', result: {} },
    { type: 'callout', title: {}, text: 'Text' }, good,
  ]), [good])
})
