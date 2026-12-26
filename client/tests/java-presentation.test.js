import test from 'node:test'
import assert from 'node:assert/strict'
import {learnerStatements} from '../../shared/javaPresentation.mjs'
import {requestJavaExecution} from '../src/features/editor/executionClient.js'
test('later lessons display only their original main statements with relative indentation intact',()=>{
 assert.equal(learnerStatements('public class Main {\n    public static void main(String[] args) {\n        int n=1;\n        if(n>0){\n            n++;\n        }\n    }\n}'),'int n=1;\nif(n>0){\n    n++;\n}')
 assert.equal(learnerStatements('boolean hasWeapon = false;'),'boolean hasWeapon = false;')
})
test('all implemented later P2 snippets retain visible diagnostic lines; Level 1 sends its full program',async()=>{
 for(const id of ['L2P2','L3P2','L4P2','L5P2','L6P2','L6P202','L7P2','L1P2']){
  const source=id==='L1P2'?'public class Main { public static void main(String[] args) {} }':'int n = 1;\nn++'
  const result=await requestJavaExecution(source,'test',{activityId:id,fetchImpl:async(path,options)=>{
   assert.equal(path,`/api/activities/${id}/executions`)
   assert.deepEqual(JSON.parse(options.body),id==='L1P2'?{sourceCode:source}:{mainBody:source})
   return new Response(JSON.stringify({status:{id:6},diagnostics:[{line:2,column:3}]}))
  }})
  assert.equal(result.diagnostics[0].line,2)
 }
})
