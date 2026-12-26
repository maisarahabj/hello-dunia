import { validateSwitchMovementState } from './switchMovementContract.mjs'
import { MOVEMENT_BOUNDS, validateMovementState } from './movementContract.mjs'
export const clampX = x => Math.max(MOVEMENT_BOUNDS.minX,Math.min(MOVEMENT_BOUNDS.maxX,x))
// Deterministic game state shared by the scene and its regression tests.
export class MovementController {
  constructor(){this.stop()}
  stop(){this.configuration=null;this.position={x:0,y:0};this.jumping=false;this.held=new Set()}
  apply(value){
    const next=value?.kind==='switch'?validateSwitchMovementState(value):validateMovementState(value),previous=this.configuration
    if(!previous||next.initializers.avatarX!==previous.initializers.avatarX)this.position.x=clampX(next.initializers.avatarX)
    if(!previous||next.initializers.avatarY!==previous.initializers.avatarY){this.position.y=next.initializers.avatarY;this.jumping=false}
    this.configuration=next
    return {...this.position}
  }
  release(key){this.held.delete(key)}
  press(key,bindings,{focused=true,repeat=false}={}){
    if(!focused||repeat||this.held.has(key)||!this.configuration)return null
    const input=bindings[key],action=this.configuration.actions[input]
    if(!action?.enabled)return null
    this.held.add(key)
    const from={...this.position}
    if(this.configuration.kind==='switch'){
      const vertical=action.dy>0
      if(vertical&&(this.jumping||from.y!==0))return null
      this.position.x=clampX(from.x+action.dx)
      if(vertical)this.jumping=true
      return {configId:this.configuration.configId,input,from,to:{x:this.position.x,y:Math.max(0,Math.min(MOVEMENT_BOUNDS.maxY,from.y+action.dy))}}
    }
    if(input==='upButton'){
      if(this.jumping||from.y!==0)return null
      this.jumping=true
      return {configId:this.configuration.configId,input,from,to:{x:from.x,y:Math.min(MOVEMENT_BOUNDS.maxY,action.dy)}}
    }
    this.position.x=clampX(from.x+action.dx)
    if(this.position.x===from.x)return null
    return {configId:this.configuration.configId,input,from,to:{...this.position}}
  }
}
