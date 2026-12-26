import test from 'node:test'
import assert from 'node:assert/strict'
import{readFileSync}from'node:fs'
import{MovementController}from'../../shared/movementController.mjs'
import{observedSwitchMovement}from'../../shared/switchMovementContract.mjs'
import{requestJavaExecution}from'../src/features/editor/executionClient.js'
import{canOpenActivity}from'../src/features/progress/dashboardProgress.js'
const cfg={kind:'switch',configId:'switch',codeVersion:'a'.repeat(64),completionReady:true,initializers:{avatarX:0,avatarY:0},avatarSpeed:5,jumpHeight:50,actions:{left:{enabled:true,dx:-5,dy:0,cases:['left'],credit:true},right:{enabled:true,dx:5,dy:0,cases:['right'],credit:true},up:{enabled:true,dx:0,dy:50,cases:['up'],credit:true},down:{enabled:true,dx:0,dy:0,cases:['default'],credit:true}}}
const bindings={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}
test('switch reuses controller with verified net movements and grounded default observations',()=>{
 const m=new MovementController();m.apply(cfg)
 assert.ok(observedSwitchMovement(cfg,m.press('ArrowLeft',bindings)));m.release('ArrowLeft')
 const event=m.press('ArrowDown',bindings);assert.deepEqual(event.from,event.to);assert.ok(observedSwitchMovement(cfg,event));m.release('ArrowDown')
 m.position.y=5;assert.equal(observedSwitchMovement(cfg,{...event,from:{x:0,y:5},to:{x:0,y:5}}),false)
 const fall={...cfg,actions:{...cfg.actions,left:{enabled:true,dx:0,dy:0,cases:['left','right'],credit:false}}};m.stop();m.apply(fall)
 const noMove=m.press('ArrowLeft',bindings);assert.deepEqual(noMove.from,noMove.to);assert.equal(observedSwitchMovement(fall,noMove),false)
})
test('switch sends exact snippet to its execution endpoint and movement canvas has no checklist',async()=>{
 await requestJavaExecution('switch(keyPressed){}','token',{activityId:'L6P202',fetchImpl:async(path,options)=>{
  assert.equal(path,'/api/activities/L6P202/executions');assert.deepEqual(JSON.parse(options.body),{mainBody:'switch(keyPressed){}'});return new Response(JSON.stringify({status:{id:3}}))
 }})
 const canvas=readFileSync(new URL('../src/features/learning/components/MovementCanvas.jsx',import.meta.url),'utf8')
 assert.equal(canvas.includes('movement-objectives'),false)
})
test('the new L7 prerequisite preserves completed learners without letting historical unlocked rows skip Switch P2',()=>{
 const activity={activity_id:'L7P1',is_active:true,prerequisite_activity_id:'L6P202'}
 assert.equal(canOpenActivity(activity,[{activityId:'L7P1',status:'unlocked'}]),false)
 assert.equal(canOpenActivity(activity,[{activityId:'L7P1',status:'completed'}]),true)
 assert.equal(canOpenActivity(activity,[{activityId:'L6P202',status:'completed'}]),true)
})
