import test from'node:test'
import assert from'node:assert/strict'
import{readFileSync}from'node:fs'
import{answerProfile}from'../src/assist/answerProfile.js'
import{findViolation}from'../src/assist/responseGuard.js'
const a=JSON.parse(readFileSync(new URL('./fixtures/l7p2.json',import.meta.url)))
test('ammo help remains conceptual and withholds complete while/do-while solutions, including renamed examples',()=>{
 const p=answerProfile(a,a.validation_rules,a.game_config)
 assert.equal(findViolation('A while loop checks its condition before executing its body.',p),null)
 assert.equal(findViolation('Use `ammo--;`',p),'activity_statement')
 assert.equal(findViolation('Try `while(rounds>0){rounds--;System.out.println(rounds);}`',p),'equivalent_example')
 assert.equal(findViolation('Try `do{rounds--;}while(rounds>0);`',p),'equivalent_example')
})
