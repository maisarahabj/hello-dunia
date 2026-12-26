import test from 'node:test'
import assert from 'node:assert/strict'
import{readFileSync}from'node:fs'
import{answerProfile}from'../src/assist/answerProfile.js'
import{findViolation}from'../src/assist/responseGuard.js'
import{taskContext}from'../../shared/taskContent.mjs'
const a=JSON.parse(readFileSync(new URL('./fixtures/l6p202.json',import.meta.url)))
test('approved Switch tasks render from JSON and Assist blocks direct activity assignments',()=>{
 assert.match(taskContext(a).steps,/Move left/);assert.match(taskContext(a).description,/ArrowDown/)
 const p=answerProfile(a,a.validation_rules,a.game_config)
 assert.equal(findViolation('Without break, Java continues into the following case.',p),null)
 assert.equal(findViolation('Use `avatarX += avatarSpeed;`',p),'activity_statement')
 assert.equal(findViolation('Try `case "right": position += step; break;`',p),'activity_statement')
})
