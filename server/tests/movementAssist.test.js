import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {answerProfile} from '../src/assist/answerProfile.js'
import {findViolation} from '../src/assist/responseGuard.js'
import {gatherState,modelContext} from '../src/assist/context.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l6p2.json',import.meta.url)))
test('structured L6P2 instructions reach Dunia Assist without private rules or automatic debugging',()=>{
 const state=gatherState({learning:{activity,progress:[]},attemptRows:[],editorCode:'unexecuted code'})
 const context=modelContext(state,{world:'W2',category:'conceptual',level:1,help:[]})
 assert.match(context.activity.instructions,/Move left/)
 assert.match(context.activity.notes,/ArrowLeft/)
 assert.equal(context.editor_code,undefined)
 assert.equal(JSON.stringify(context).includes('expected_relative_change'),false)
 const profile=answerProfile(activity,activity.validation_rules,activity.game_config)
 assert.equal(findViolation('An else if branch is tested after earlier conditions are false.',profile),null)
 assert.equal(findViolation('Use `avatarX = avatarX + avatarSpeed;`',profile),'activity_statement')
})
