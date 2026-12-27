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

test('structured replies support safe headings and lists', () => {
  const blocks = replyBlocks('**What it means**\nA value with two states.\n\n- Use `true`.\n- Use **care**.\n\n## Think about it\n1. Read the result.\n2. Ask why.\n\n<script>alert(1)</script>')
  assert.equal(blocks[0].type, 'heading')
  assert.equal(blocks[1].type, 'text')
  assert.equal(blocks[2].type, 'list')
  assert.equal(blocks[2].ordered, false)
  assert.equal(blocks[2].items.length, 2)
  assert.deepEqual(blocks[2].items[0][1], { type: 'code', text: 'true' })
  assert.equal(blocks[3].type, 'heading')
  assert.equal(blocks[4].ordered, true)
  assert.equal(blocks[4].items.length, 2)
  assert.equal(blocks[5].parts[0].text, '<script>alert(1)</script>')
})

test('comparison tables keep inline code, normalize rows and treat HTML as text', () => {
  const [table] = replyBlocks('| Value | Meaning |\n| --- | --- |\n| `true` | <b>yes</b> |\n| `false` |')
  assert.equal(table.type, 'table')
  assert.equal(table.headers.length, 2)
  assert.deepEqual(table.rows[0][0], [{ type: 'code', text: 'true' }])
  assert.deepEqual(table.rows[0][1], [{ type: 'plain', text: '<b>yes</b>' }])
  assert.deepEqual(table.rows[1][1], [])
  assert.equal(replyBlocks('a | b\nnot a table')[0].type, 'text')
})

test('headings group their text, tables and examples into Learn-style sections', async () => {
  const { replySections } = await import('../src/features/assist/replyBlocks.js')
  const sections = replySections('A short opening.\n\n**Compare**\n| A | B |\n| --- | --- |\n| One | Two |\n\n```java\nboolean ready = false;\n```\n\n**Think about it**\nWhat could change?')
  assert.equal(sections.length, 3)
  assert.equal(sections[0].title, null)
  assert.deepEqual(sections[1].title, [{ type: 'plain', text: 'Compare' }])
  assert.deepEqual(sections[1].blocks.map(block => block.type), ['table', 'code'])
  assert.equal(sections[2].blocks[0].type, 'text')
})

test('game tutor headings and emphasis do not expose Markdown markers', () => {
  const blocks = replyBlocks("**What's happening?**:\n- The state is **enabled**.\n- This is *reported*, not verified.\n\n__Your next move__:\nObserve `true`.")
  assert.equal(blocks[0].type, 'heading')
  assert.deepEqual(blocks[0].parts, [{ type: 'plain', text: "What's happening?" }])
  assert.ok(blocks[1].items[1].some(part => part.type === 'emphasis' && part.text === 'reported'))
  assert.deepEqual(blocks[2].parts, [{ type: 'plain', text: 'Your next move' }])
  assert.equal(replyBlocks('###### A short heading')[0].type, 'heading')
})
