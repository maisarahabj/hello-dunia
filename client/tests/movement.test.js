import test from 'node:test'
import assert from 'node:assert/strict'
import {MovementController} from '../../shared/movementController.mjs'
import {observedMovement} from '../../shared/movementContract.mjs'
const bindings={ArrowLeft:'leftButton',ArrowRight:'rightButton',ArrowUp:'upButton'}
const config=(changes={})=>({configId:'verified',initializers:{avatarX:0,avatarY:0},avatarSpeed:5,jumpHeight:50,actions:{leftButton:{enabled:true,dx:-5,dy:0},rightButton:{enabled:true,dx:5,dy:0},upButton:{enabled:true,dx:0,dy:50}},...changes})
test('movement requires focus and verified controls; discrete presses accumulate and repeat/unsupported/boundary do not count',()=>{
  const m=new MovementController();assert.equal(m.press('ArrowLeft',bindings),null);m.apply(config())
  assert.equal(m.press('ArrowLeft',bindings,{focused:false}),null)
  assert.equal(m.press('a',bindings),null)
  for(let i=0;i<3;i++){const e=m.press('ArrowLeft',bindings);assert.ok(observedMovement(config(),e));assert.equal(m.press('ArrowLeft',bindings),null);m.release('ArrowLeft')}
  assert.equal(m.position.x,-15)
  assert.equal(m.press('ArrowRight',bindings,{repeat:true}),null)
  m.position.x=-300;assert.equal(m.press('ArrowLeft',bindings),null)
  assert.equal(observedMovement(config(),{input:'leftButton',from:{x:-300,y:0},to:{x:-300,y:0}}),false)
})
test('re-execution compares initializers rather than live positions and Stop disables all controls',()=>{
  const m=new MovementController();m.apply(config());m.position={x:65,y:23}
  m.apply(config({configId:'new',avatarSpeed:9,actions:{...config().actions,leftButton:{enabled:true,dx:-9,dy:0},rightButton:{enabled:true,dx:9,dy:0}}}))
  assert.deepEqual(m.position,{x:65,y:23})
  m.apply(config({initializers:{avatarX:12,avatarY:0}}));assert.deepEqual(m.position,{x:12,y:23})
  m.apply(config({initializers:{avatarX:12,avatarY:25}}));assert.deepEqual(m.position,{x:12,y:25})
  const before=structuredClone(m.position);assert.throws(()=>m.apply({}));assert.deepEqual(m.position,before)
  m.stop();assert.deepEqual(m.position,{x:0,y:0});assert.equal(m.press('ArrowLeft',bindings),null)
})
test('jump proof requires ground launch and actual peak; double jump is ignored and partial Java disables missing branches',()=>{
  const m=new MovementController();m.apply(config())
  const jump=m.press('ArrowUp',bindings);assert.ok(observedMovement(config(),jump))
  m.release('ArrowUp');assert.equal(m.press('ArrowUp',bindings),null)
  assert.equal(observedMovement(config(),{...jump,to:{x:0,y:0}}),false)
  m.stop();m.apply(config({actions:{...config().actions,rightButton:{enabled:false,dx:0,dy:0},upButton:{enabled:false,dx:0,dy:0}}}))
  assert.equal(m.press('ArrowRight',bindings),null);assert.equal(m.press('ArrowUp',bindings),null)
})
