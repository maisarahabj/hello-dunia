import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {answerProfile} from '../src/assist/answerProfile.js'
import {findViolation} from '../src/assist/responseGuard.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l5p2.json',import.meta.url)))
test('L5P2 reuses Dunia Assist without arithmetic-only fields or exposing its activity answer',()=>{
 const profile=answerProfile(activity,activity.validation_rules,activity.game_config)
 assert.deepEqual(profile.operatorShapes,[])
 assert.equal(findViolation('A boolean stores either true or false.',profile),null)
 assert.equal(findViolation('For an unrelated lamp: `boolean lampOn = true;`',profile),null)
 assert.equal(findViolation('Use `boolean hasWeapon = true;`',profile),'activity_statement')
 assert.equal(findViolation('Set hasWeapon equals true.',profile),'activity_statement')
})
