import {MOVEMENT_BOUNDS,validateMovementState} from './movementContract.mjs'
export const SWITCH_INPUTS=['left','right','up','down']
export const SWITCH_MISSIONS={left:'move_left',right:'move_right',up:'jump',down:'test_default'}
export function validateSwitchMovementState(state){
 if(!state||state.kind!=='switch'||typeof state.codeVersion!=='string'||!/^[a-f0-9]{64}$/.test(state.codeVersion)||typeof state.completionReady!=='boolean')throw new Error('Missing verified Java switch state.')
 const base=validateMovementState({...state,actions:Object.fromEntries(['leftButton','rightButton','upButton'].map(key=>[key,{enabled:false,dx:0,dy:0}]))})
 const actions={}
 for(const input of SWITCH_INPUTS){
  const a=state.actions?.[input]
  if(!a||a.enabled!==true||!Number.isInteger(a.dx)||!Number.isInteger(a.dy)||Math.abs(a.dx)>10000||Math.abs(a.dy)>10000||typeof a.credit!=='boolean'||!Array.isArray(a.cases)||a.cases.length>24||!a.cases.every(c=>typeof c==='string'&&c.length<=64))throw new Error('Invalid verified switch action.')
  actions[input]={...a,cases:[...a.cases]}
 }
 return{...base,kind:'switch',codeVersion:state.codeVersion,completionReady:state.completionReady,actions}
}
export function observedSwitchMovement(configuration,event){
 const state=validateSwitchMovementState(configuration),action=state.actions[event?.input],from=event?.from,to=event?.to
 if(!action?.credit||!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite)||[from.x,to.x].some(x=>x<MOVEMENT_BOUNDS.minX||x>MOVEMENT_BOUNDS.maxX)||[from.y,to.y].some(y=>y<0||y>MOVEMENT_BOUNDS.maxY))return false
 if(event.input==='down')return from.y===0&&to.y===0&&from.x===to.x
 if(event.input==='up')return from.y===0&&to.x===from.x&&Math.abs(to.y-action.dy)<.001
 const expected=Math.max(MOVEMENT_BOUNDS.minX,Math.min(MOVEMENT_BOUNDS.maxX,from.x+action.dx))
 return expected!==from.x&&Math.abs(to.x-expected)<.001&&Math.abs(to.y-from.y)<.001
}
