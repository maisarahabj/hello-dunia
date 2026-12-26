import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { executeItemArray, decodeItemFrame } from '../src/activities/itemArrayExecution.js'
import { describeExecution } from '../src/diagnostics/executionFeedback.js'
const activity=JSON.parse(readFileSync(new URL('./fixtures/l8p2.json',import.meta.url)))
export const fill='String[] items = {"heart", "weapon", "coin"};'
const replace=fill+'\nitems[0] = "coin";'
const access=replace+'\nSystem.out.println(items[1]);'
function runner(t){const dir=mkdtempSync(join(tmpdir(),'dunia-items-test-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return (source,options={})=>executeItemArray(source,activity,{}, {...options,executeJava:async({sourceCode})=>{
 writeFileSync(join(dir,'Main.java'),sourceCode)
 const compiled=spawnSync('javac',['Main.java'],{cwd:dir,encoding:'utf8',timeout:15000})
 if(compiled.status!==0)return {status:{id:6},compile_output:compiled.stderr}
 const result=spawnSync('java',['Main'],{cwd:dir,encoding:'utf8',timeout:4000})
 return {status:{id:result.error?5:result.status===0?3:11},stdout:result.stdout,stderr:result.stderr}
}})}
test('real Java produces all three sequential array objectives and actual console output',async t=>{
 const run=runner(t)
 for(const [code,done,id,items] of [[fill,[],'fill',['heart','weapon','coin']],[replace,['fill'],'replace',['coin','weapon','coin']],[access,['fill','replace'],'access',['coin','weapon','coin']]]){
 const r=await run(code,{completedMissions:done});assert.equal(r.status.id,3,r.compile_output);assert.equal(r.bridgeError,null);assert.deepEqual(r.gameState?.items,items);assert.equal(r.activityValidation.missionId,id);assert.equal(r.stdout,id==='access'?'weapon\n':'')
 }
})
test('hardcoded output, rewritten declaration, nonexecuted operations and wrong order earn no credit',async t=>{
 const run=runner(t)
 for(const [source,done] of [[fill.replace('heart','coin'),['fill']],[replace+'\nSystem.out.println("weapon");',['fill','replace']],[fill+'\nif(false){items[0]="coin";}',['fill']],[access,[]],[replace+'\nString found=items[1]; found="weapon";System.out.println(found);',['fill','replace']],[replace+'\nString found=items[1];System.out.println("weapon");',['fill','replace']]]){
 const r=await run(source,{completedMissions:done});assert.equal(r.status.id,3,r.compile_output);assert.equal(r.activityValidation.missionId,null)
 }
})
test('equivalent syntax, computed indexes and printing a retrieved local variable are accepted',async t=>{
 const run=runner(t)
 const r=await run('final String items[] = new String[]{"heart","weapon","coin"};\nint i=0; (items) /* [ comment */ [ i ] /* = */ = "coin";\nString found = (items) [ i+1 ];\nSystem.out.println((found)); // trailing comment',{completedMissions:['fill','replace']})
 assert.equal(r.status.id,3,r.compile_output);assert.equal(r.activityValidation.missionId,'access')
})
test('invalid values, nulls and lengths are rejected; exploration permits one to five slots',async t=>{
 const run=runner(t)
 for(const source of ['String[] items={"shield","", ""};','String[] items={null,"", ""};','String[] items={"coin"};','String[] items={"coin","coin","coin","coin","coin","coin"};'])assert.equal((await run(source)).gameState,null)
 for(const source of ['String[] items={"coin"};System.out.println(items.length);','String[] items={"heart","weapon","coin","heart",""};items[0]=items[1];']){
 const r=await run(source,{completed:true});assert.equal(r.status.id,3,r.compile_output);assert.ok(r.gameState)
 }
 assert.equal((await run('String[] items={"","","","","",""};',{completed:true})).gameState,null)
})
test('compiler/runtime errors map to learner lines and preserve actual Java errors',async t=>{
 const run=runner(t)
 const bad=await run(fill+'\nitems[0] = ;');assert.equal(bad.status.id,6);assert.equal(describeExecution(bad,bad.sourceMap).diagnostics[0].line,2)
 const bounds=await run(fill+'\nSystem.out.println(items[3]);');assert.equal(bounds.status.id,11);assert.match(bounds.stderr,/ArrayIndexOutOfBoundsException/);assert.equal(describeExecution(bounds,bounds.sourceMap).diagnostics[0].line,2);assert.equal(bounds.gameState,null)
 for(const value of [null,'weapon\n',Buffer.alloc(60).toString('base64')])assert.throws(()=>decodeItemFrame(value,'a'.repeat(32)))
})
