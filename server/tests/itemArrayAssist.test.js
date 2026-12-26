import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {answerProfile} from '../src/assist/answerProfile.js'
import {findViolation} from '../src/assist/responseGuard.js'
import {gatherState,modelContext} from '../src/assist/context.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l8p2.json',import.meta.url)))
test('array tutoring withholds activity operations while allowing unrelated array education',()=>{
 const profile=answerProfile(activity,activity.validation_rules,activity.game_config)
 for(const reply of ['Use `items[0] = "coin";`','Try `String[] items = {"heart","weapon","coin"};`','Write `System.out.println(items[1]);`','Try `String[] supplies = {"heart","weapon","coin"};`'])assert.equal(findViolation(reply,profile),'activity_statement')
 assert.equal(findViolation('Indexes begin at zero. Which position holds the second animal?',profile),null)
 assert.equal(findViolation('For example, `String[] animals = {"cat", "dog"};`',profile),null)
})
test('model context includes current objective and run feedback, without private validation/configuration',()=>{
 const state=gatherState({learning:{activity,progress:[{activity_id:'L8P2',status:'unlocked',learning_evidence:{events:[{kind:'item_array_mission',missionId:'fill'}]}}]},attemptRows:[],editorCode:'String[] items={"heart","",""};'})
 const context=modelContext(state,{world:'W2',category:'conceptual',level:1,help:[]})
 assert.equal(context.learner.objectives[0].done,true);assert.equal(context.learner.objectives[1].done,false)
 const text=JSON.stringify(context)
 for(const field of ['expected_array','validation_rules','previous_value','game_config','required_missions'])assert.equal(text.includes(field),false)
})
