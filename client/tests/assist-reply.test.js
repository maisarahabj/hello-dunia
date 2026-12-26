import test from 'node:test'
import assert from 'node:assert/strict'
import { replyBlocks } from '../src/features/assist/replyBlocks.js'

test('replies become text, inline code and code blocks, never markup', () => {
  assert.deepEqual(replyBlocks('Use **care** with `int`.\n\n```java\nint a = b;\n```\nDone'), [
    { type: 'text', parts: [{ type: 'plain', text: 'Use ' }, { type: 'strong', text: 'care' }, { type: 'plain', text: ' with ' }, { type: 'code', text: 'int' }, { type: 'plain', text: '.' }] },
    { type: 'code', code: 'int a = b;' }, { type: 'text', parts: [{ type: 'plain', text: 'Done' }] },
  ])
  assert.deepEqual(replyBlocks('<img onerror=x>'), [{ type: 'text', parts: [{ type: 'plain', text: '<img onerror=x>' }] }])
  assert.deepEqual(replyBlocks('```java\nint a'), [{ type: 'code', code: 'int a' }])
  assert.deepEqual(replyBlocks(null), [])
})
