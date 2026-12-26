import test from 'node:test'
import assert from 'node:assert/strict'
import{readFileSync,mkdtempSync,writeFileSync,rmSync}from'node:fs'
import{spawnSync}from'node:child_process'
import{tmpdir}from'node:os'
import{join}from'node:path'
import{executeSwitchMovement,decodeSwitchFrame}from'../src/activities/switchMovementExecution.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l6p202.json',import.meta.url)))
const declarations='int avatarX=0;int avatarY=0;int avatarSpeed=5;int jumpHeight=50;'
const cases='switch(keyPressed){case "left":avatarX-=avatarSpeed;break;case "right":avatarX=avatarSpeed+avatarX;break;case "up":avatarY+=jumpHeight;break;default:break;}'
function runner(){const dir=mkdtempSync(join(tmpdir(),'dunia-switch-'));return{close:()=>rmSync(dir,{recursive:true,force:true}),run:source=>executeSwitchMovement(source,activity,{}, {executeJava:async({sourceCode})=>{
 writeFileSync(join(dir,'Main.java'),sourceCode);const c=spawnSync('javac',['Main.java'],{cwd:dir,encoding:'utf8',timeout:15000});if(c.status!==0)return{status:{id:6},compile_output:c.stderr}
 const r=spawnSync('java',['Main'],{cwd:dir,encoding:'utf8',timeout:5000});return{status:{id:r.status===0?3:11},stdout:r.stdout,stderr:r.stderr}
}})}}
test('real Java starter and complete switch preserve source traces and enable only correct objective credit',async t=>{
 const r=runner();t.after(r.close)
 const starter=await r.run(activity.starter_code)
 assert.equal(starter.bridgeError,null);assert.equal(starter.gameState.actions.left.dx,-5);assert.equal(starter.gameState.actions.right.dx,0);assert.equal(starter.gameState.completionReady,false)
 const full=await r.run(declarations+cases);assert.equal(full.bridgeError,null);assert.equal(full.gameState.completionReady,true);assert.equal(full.gameState.actions.down.credit,true);assert.deepEqual(full.gameState.actions.down.cases,['default'])
 const repeat=await r.run(declarations+cases);assert.equal(repeat.gameState.codeVersion,full.gameState.codeVersion);assert.notEqual(repeat.gameState.configId,full.gameState.configId)
 const changed=await r.run(declarations.replace('avatarSpeed=5','avatarSpeed=9').replace('jumpHeight=50','jumpHeight=80')+cases);assert.equal(changed.gameState.actions.right.dx,9);assert.equal(changed.gameState.actions.up.dy,80)
})
test('missing break is valid Java with genuine fall-through and zero net left displacement; default must be explicit and unchanged',async t=>{
 const r=runner();t.after(r.close)
 const fall=await r.run(declarations+cases.replace('avatarX-=avatarSpeed;break;','avatarX-=avatarSpeed;'))
 assert.equal(fall.status.id,3);assert.equal(fall.bridgeError,null);assert.equal(fall.gameState.actions.left.dx,0);assert.deepEqual(fall.gameState.actions.left.cases,['left','right']);assert.equal(fall.gameState.actions.left.credit,false)
 for(const c of [cases.replace('default:break;',''),cases.replace('default:break;','case "down":break;default:break;'),cases.replace('default:break;','default:avatarX+=avatarSpeed;break;'),cases.replace('default:break;','default:avatarX-=avatarSpeed;avatarX+=avatarSpeed;break;')]){
  const result=await r.run(declarations+c);assert.equal(result.status.id,3);assert.equal(result.bridgeError,null);assert.equal(result.gameState.actions.down.credit,false);assert.equal(result.gameState.completionReady,false)
 }
 const last=await r.run(declarations+cases.replace('avatarY+=jumpHeight;break;','avatarY+=jumpHeight;'))
 assert.equal(last.gameState.actions.up.credit,false)
})
test('compiler/runtime failures and non-relative constructs never replace controls, frames reject foreign stdout',async t=>{
 const r=runner();t.after(r.close)
 const bad=await r.run(declarations+cases.replace('avatarX-=avatarSpeed;','avatarX-=avatarSpeed'))
 assert.equal(bad.status.id,6);assert.equal(bad.gameState,null)
 const runtime=await r.run(declarations+'int zero=0;int bad=1/zero;'+cases);assert.equal(runtime.status.id,11);assert.equal(runtime.gameState,null)
 for(const source of [declarations+cases.replace('avatarX-=avatarSpeed','avatarX=-5'),declarations+'String keyPressed="left";'+cases,declarations+cases.replace('case "left":','case "left" ->')])assert.equal((await r.run(source)).gameState,null)
 for(const value of [null,'hello',Buffer.alloc(600).toString('base64')])assert.throws(()=>decodeSwitchFrame(value,'a'.repeat(32)))
})
