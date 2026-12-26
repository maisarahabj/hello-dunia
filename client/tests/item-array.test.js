import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ItemArrayGame,validateItemArrayState,validateItems} from '../../shared/itemArrayContract.mjs'
import {requestJavaExecution} from '../src/features/editor/executionClient.js'
import {mapActivity} from '../src/models/activityModel.js'
const activity=JSON.parse(readFileSync(new URL('../../server/tests/fixtures/l8p2.json',import.meta.url)))
test('Supabase starter code decodes correctly and only the public activity fields are mapped',()=>{
 const mapped=mapActivity(activity)
 assert.equal(mapped.starterCode,'String[] items = {"heart", "", ""};')
 assert.equal(mapped.validation_rules,undefined)
})
test('initial items, health and ammo; collection is once per run and does not mutate the array',()=>{
 const model=new ItemArrayGame(activity.game_config)
 assert.deepEqual(model.items,['heart','','']);assert.equal(model.health,45.5);assert.equal(model.coins,8);assert.equal(model.ammo,100)
 assert.equal(model.collect(0),true);assert.equal(model.health,55.5);assert.equal(model.collect(0),false)
 assert.deepEqual(model.items,['heart','',''])
 model.apply({kind:'item_array',items:['heart','weapon','coin','heart','coin']})
 for(let i=0;i<5;i++)assert.equal(model.fire(),true)
 assert.equal(model.ammo,95);model.collect(1);assert.equal(model.ammo,100);model.collect(2);assert.equal(model.coins,9)
 model.health=95;model.collect(0);assert.equal(model.health,100)
 model.reset();assert.equal(model.health,45.5);assert.equal(model.coins,8);assert.equal(model.ammo,100);assert.equal(model.collected.size,0)
 assert.deepEqual(model.items,['heart','weapon','coin','heart','coin'])
 for(let i=0;i<100;i++)assert.equal(model.fire(),true)
 assert.equal(model.fire(),false);assert.equal(model.ammo,0)
})
test('invalid bridge payloads and out-of-range lengths cannot replace a valid game state',()=>{
 const game=new ItemArrayGame(activity.game_config)
 for(const items of [null,[],['shield'],[null],['','','','','','']]){
 assert.throws(()=>game.apply({kind:'item_array',items}));assert.deepEqual(game.items,['heart','',''])
 }
 assert.throws(()=>validateItems(['coin'],activity.validation_rules))
 assert.deepEqual(validateItems(['coin','coin','','','heart'],activity.validation_rules,true).items,['coin','coin','','','heart'])
 assert.throws(()=>validateItemArrayState({items:['heart']}))
})

test('array editor uses the authenticated L8P2 snippet execution endpoint',async()=>{
 const code='String[] items={"heart","",""};'
 await requestJavaExecution(code,'fixture-token',{activityId:'L8P2',fetchImpl:async(path,options)=>{
  assert.equal(path,'/api/activities/L8P2/executions');assert.deepEqual(JSON.parse(options.body),{mainBody:code});assert.equal(options.headers.Authorization,'Bearer fixture-token')
  return new Response(JSON.stringify({status:{id:3}}))
 }})
})
