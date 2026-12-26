import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {taskBlocks,taskContext,displayCode} from '../../shared/taskContent.mjs'
import {normalizeContent} from '../src/features/learning/contentBlocks.js'
const records=JSON.parse(readFileSync(new URL('./fixtures/structured-tasks.json',import.meta.url)))
test('all 17 populated live task records and 10 placeholders normalize without object text',()=>{
  assert.equal(records.length,27)
  assert.equal(records.filter(row=>taskBlocks(row.task_steps_json).length).length,17)
  for(const row of records){
    const steps=taskBlocks(row.task_steps_json),description=taskBlocks(row.task_desc_json)
    assert.equal(normalizeContent(steps).length,steps.length,row.activity_id)
    assert.equal(normalizeContent(description).length,description.length,row.activity_id)
    const context=taskContext(row)
    assert.equal(typeof context.steps,'string');assert.equal(typeof context.description,'string')
    assert.ok(!context.steps.includes('[object Object]'),row.activity_id)
    assert.ok(!context.description.includes('[object Object]'),row.activity_id)
  }
  const keys=taskBlocks(records.find(row=>row.activity_id==='L6P2').task_desc_json).find(block=>block.type==='keyboard_guide').keys
  assert.equal(keys.length,4);assert.equal(keys.find(k=>k.key==='ArrowDown').enabled,false)
})
test('JSON fields fall back independently, malformed blocks are skipped and nested order and numbering survive',()=>{
  const source={task_steps:'Legacy steps',task_desc:'Legacy description',task_steps_json:[{type:'step',number:2,title:'2. Keep title',content:[{type:'paragraph',text:'2. Start'},{type:'code',code:'int x=0;'},{type:'paragraph',text:'Finish'}]}],task_desc_json:{bad:true}}
  const blocks=taskBlocks(source.task_steps_json)
  assert.equal(blocks[0].title,'Keep title');assert.deepEqual(blocks[0].content.map(b=>b.type),['paragraph','code','paragraph'])
  assert.equal(blocks[0].content[0].text,'Start');assert.equal(taskContext(source).description,'Legacy description')
  assert.equal(taskContext({...source,task_steps_json:'invalid',task_desc_json:[{type:'paragraph',text:'JSON notes'}]}).steps,'Legacy steps')
  for(const invalid of [null,[],{},'[broken]',[null,{type:'step',content:[{type:'unknown'}]},{type:'table',headers:['x'],rows:[[{}]]},{type:'paragraph',text:{}}]])assert.deepEqual(taskBlocks(invalid),[])
})
test('code line separators preserve Java string escapes and indentation',()=>{
  assert.equal(displayCode('if (leftButton) {\\n    avatarX -= avatarSpeed;\\n}'),'if (leftButton) {\n    avatarX -= avatarSpeed;\n}')
  assert.equal(displayCode('System.out.println("a\\nb");\\nint n=1;'),'System.out.println("a\\nb");\nint n=1;')
})
