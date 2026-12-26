import test from'node:test'
import assert from'node:assert/strict'
import{readFileSync,mkdtempSync,writeFileSync,rmSync}from'node:fs'
import{spawnSync}from'node:child_process'
import{tmpdir}from'node:os'
import{join}from'node:path'
import{executeAmmo,decodeAmmoFrame}from'../src/activities/ammoExecution.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l7p2.json',import.meta.url)))
const program=(loop,ammo=100,enabled=true)=>`public class Main{public static void main(String[] args){int ammo=${ammo};boolean spacebarButton=${enabled};if(spacebarButton){${loop}}}}`
const loops={for:'for(int i=ammo;i>0;i--){ammo--;System.out.println(ammo);}',while:'while(ammo>0){ammo-=1;System.out.println(ammo);}',do_while:'do{ammo=ammo-1;System.out.println(ammo);}while(ammo>0);'}
function runner(){const dir=mkdtempSync(join(tmpdir(),'dunia-ammo-test-'));return{close:()=>rmSync(dir,{recursive:true,force:true}),run:(source,options={})=>executeAmmo(source,activity,{}, {...options,executeJava:async({sourceCode})=>{
 writeFileSync(join(dir,'Main.java'),sourceCode);const c=spawnSync('javac',['Main.java'],{cwd:dir,encoding:'utf8',timeout:15000});if(c.status!==0)return{status:{id:6},compile_output:c.stderr}
 const r=spawnSync('java',['Main'],{cwd:dir,encoding:'utf8',timeout:5000});return{status:{id:r.status===0?3:11},stdout:r.stdout,stderr:r.stderr}
}})}}
test('complete Main runs once with genuine initial/final ammo, loop type and all 100 Java outputs',async t=>{
 const r=runner();t.after(r.close)
 for(const[type,loop]of Object.entries(loops)){
  const result=await r.run(type==='for'?activity.starter_code:program(loop),{completedMissions:type==='for'?[]:type==='while'?['for']:['for','while']})
  assert.equal(result.status.id,3);assert.equal(result.bridgeError,null);assert.equal(result.gameState.loopType,type);assert.equal(result.gameState.initialAmmo,100);assert.equal(result.gameState.finalAmmo,0);assert.equal(result.gameState.values.length,100);assert.equal(result.gameState.values[0],99);assert.equal(result.gameState.values.at(-1),0);assert.equal(result.activityValidation.passed,false)
 }
 const wrong=await r.run(program(loops.while));assert.equal(wrong.gameState,null)
})
test('free exploration reproduces partial/zero executions and rejects invalid ammo or increasing output',async t=>{
 const r=runner();t.after(r.close);const options={completed:true}
 for(const[source,count,final]of [[program(loops.while,50),50,0],[program(loops.while,50,false),0,50],[program('while(ammo<0){ammo--;System.out.println(ammo);}',50),0,50],[program('do{ammo--;System.out.println(ammo);}while(ammo<0);',50),1,49],[program(loops.while,0),0,0]]){
  const result=await r.run(source,options);assert.equal(result.bridgeError,null);assert.equal(result.gameState.values.length,count);assert.equal(result.gameState.finalAmmo,final)
 }
 for(const source of [program(loops.while,-1),program(loops.while,101),program('while(ammo<101){ammo++;System.out.println(ammo);}'),program('while(ammo>0){ammo-=2;System.out.println(ammo);}'),program('do{ammo--;System.out.println(ammo);}while(ammo<0);',0)])assert.equal((await r.run(source,options)).gameState,null)
})
test('hardcoded output, unrelated/unsafe source, compiler/runtime errors and infinite loops cannot enable firing',async t=>{
 const r=runner();t.after(r.close)
 for(const source of [program('for(int i=99;i>=0;i--){System.out.println(i);}'),program('for(int i=99;i>=0;i--){ammo=i;System.out.println(ammo);}'),program(loops.for).replace('System.out.println(ammo)','System.out.println(99)'),program(loops.for).replace('ammo--;','ammo--'),program(loops.for).replace('int ammo=100','int ammo=1/0')])assert.equal((await r.run(source)).gameState,null)
 const infinite=await r.run(program('for(;;){ammo--;System.out.println(ammo);}'))
 assert.notEqual(infinite.status.id,3);assert.equal(infinite.gameState,null)
 for(const value of [null,'99\n98',Buffer.alloc(60).toString('base64')])assert.throws(()=>decodeAmmoFrame(value,'a'.repeat(32)))
})


test('statement-only ammo code is wrapped internally and compiler locations exclude the wrapper', async t=>{
 const r=runner();t.after(r.close)
 const source=`int ammo=100;
boolean spacebarButton=true;
if(spacebarButton){${loops.for}}`
 const result=await r.run(source,{snippet:true})
 assert.equal(result.status.id,3);assert.equal(result.gameState.values.length,100)
 assert.equal(result.sourceMap.start,3)
 const bad=await r.run(source.replace('int ammo=100;','int ammo=100'),{snippet:true})
 assert.equal(bad.status.id,6);assert.equal(bad.gameState,null);assert.equal(bad.sourceMap.start,3)
})
