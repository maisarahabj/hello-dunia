import test from 'node:test'
import assert from 'node:assert/strict'
import {analyseBooleanSource} from '../src/activities/booleanSource.js'
import {analyseMovementSource} from '../src/activities/movementSource.js'
test('cached compiler analysis is isolated by source and returns fresh metadata; aborted requests remain cancelled',async()=>{
 const source='boolean hasWeapon=true;'
 const first=await analyseBooleanSource(source);first.declarations.hasWeapon.type='mutated'
 assert.equal((await analyseBooleanSource(source)).declarations.hasWeapon.type,'boolean')
 assert.equal((await analyseBooleanSource('int hasWeapon=1;')).declarations.hasWeapon.type,'OTHER')
 const control=new AbortController();control.abort()
 await assert.rejects(analyseBooleanSource(source,control.signal),{code:'execution-request-cancelled'})
 const movement='int avatarX=0; int avatarY=0; int avatarSpeed=5; int jumpHeight=50; if(leftButton){avatarX-=avatarSpeed;}'
 assert.equal((await analyseMovementSource(movement)).branches.leftButton.horizontal,true)
 assert.equal((await analyseMovementSource(movement.replace('avatarX-=avatarSpeed','avatarY+=jumpHeight'))).branches.leftButton.horizontal,false)
})
