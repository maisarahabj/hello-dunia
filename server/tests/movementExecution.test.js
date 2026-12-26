import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { executeMovement, decodeMovementFrame } from '../src/activities/movementExecution.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l6p2.json',import.meta.url)))
const declarations='int avatarX=0; int avatarY=0; int avatarSpeed=5; int jumpHeight=50;'
const branches='if(leftButton){avatarX-=avatarSpeed;}else if(rightButton){avatarX=avatarSpeed+avatarX;}else if(upButton){avatarY+=jumpHeight;}'
function runner(){
  const dir=mkdtempSync(join(tmpdir(),'dunia-movement-'))
  return {close:()=>rmSync(dir,{recursive:true,force:true}),run:source=>executeMovement(source,activity,{}, {executeJava:async({sourceCode})=>{
    writeFileSync(join(dir,'Main.java'),sourceCode)
    const compile=spawnSync('javac',['Main.java'],{cwd:dir,encoding:'utf8',timeout:15000})
    if(compile.status!==0)return{status:{id:6},compile_output:compile.stderr}
    const run=spawnSync('java',['Main'],{cwd:dir,encoding:'utf8',timeout:5000})
    return{status:{id:run.status===0?3:11},stdout:run.stdout,stderr:run.stderr}
  }})}
}
test('real Java starter, partial branches and equivalent relative expressions enable only verified actions',async t=>{
  const r=runner();t.after(r.close)
  const starter=await r.run(activity.starter_code)
  assert.equal(starter.bridgeError,null);assert.equal(starter.gameState.actions.leftButton.enabled,true)
  assert.equal(starter.gameState.actions.rightButton.enabled,false);assert.equal(starter.gameState.actions.upButton.enabled,false)
  const full=await r.run(declarations+branches)
  assert.equal(full.status.id,3);assert.equal(full.bridgeError,null)
  assert.deepEqual(Object.values(full.gameState.actions).map(a=>[a.dx,a.dy]),[[-5,0],[5,0],[0,50]])
  assert.equal(full.activityValidation.passed,false)
  const changed=await r.run(declarations.replace('avatarSpeed=5','avatarSpeed=9').replace('jumpHeight=50','jumpHeight=80')+branches)
  assert.equal(changed.gameState.actions.rightButton.dx,9);assert.equal(changed.gameState.actions.upButton.dy,80)
})
test('hardcoded destinations, wrong axis/input, idle movement and unsupported source cannot enable controls',async t=>{
  const r=runner();t.after(r.close)
  for(const body of ['if(leftButton){avatarX=-5;}','if(leftButton){avatarY+=jumpHeight;}','if(leftButton){avatarX+=avatarSpeed;}','if(leftButton){avatarX-=avatarSpeed;}else{avatarX+=avatarSpeed;}','if(leftButton){avatarX-=avatarSpeed;} if(rightButton){avatarX+=avatarSpeed;}']){
    const result=await r.run(declarations+body);assert.equal(result.gameState,null,body)
  }
  for(const body of [declarations+'boolean leftButton=true;'+branches,declarations.replace('int avatarX','double avatarX')+branches,declarations+'while(true){break;}'+branches])assert.equal((await r.run(body)).gameState,null)
})
test('compiler failures and runtime failures preserve missing state, and frames cannot be supplied as ordinary stdout',async t=>{
  const r=runner();t.after(r.close)
  const compile=await r.run(declarations+'if(leftButton){avatarX-=avatarSpeed}')
  assert.equal(compile.status.id,6);assert.equal(compile.gameState,null)
  const runtime=await r.run(declarations+'int zero=0; int bad=1/zero;'+branches)
  assert.equal(runtime.status.id,11);assert.equal(runtime.gameState,null)
  for(const value of [null,'false','0'.repeat(32),Buffer.alloc(420).toString('base64')])assert.throws(()=>decodeMovementFrame(value,'a'.repeat(32)))
})
