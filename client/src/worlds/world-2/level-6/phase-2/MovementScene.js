import { ASSETS } from '../../../../lib/assets.js'
import { loadPhase2Avatar, preparePhase2Avatar } from '../../../../game/phase2Avatar.js'
import { MovementController } from '../../../../../../shared/movementController.mjs'
const world=ASSETS.worlds.world1.level2.shared
export const createMovementScene=(bridge,bindings,{switchMode=false}={})=>Phaser=>class MovementScene extends Phaser.Scene {
  constructor(){super(switchMode?'L6P202':'L6P2')}
  preload(){
    this.load.image('movement-sky',world.sky);this.load.image('movement-ground',world.platformTile)
    loadPhase2Avatar(this,{walking:true})
    this.load.on('loaderror',()=>{this.failed=true;bridge.dispatchEvent(new Event('asset-error'))})
  }
  create(){
    if(this.failed)return
    this.model=new MovementController()
    this.add.image(0,-46,'movement-sky').setOrigin(0).setDisplaySize(688,688)
    this.add.tileSprite(0,344,688,32,'movement-ground').setOrigin(0).setTileScale(.5)
    this.avatar=this.add.sprite(344,344,'p2-standing').setOrigin(.5,1).setScale(preparePhase2Avatar(this,{walking:true})*376/264)
    for(const direction of ['left','right'])this.anims.create({key:`movement-walk-${direction}`,frames:Array.from({length:4},(_,i)=>({key:`p2-walk-${direction}-${i}`})),frameRate:12,repeat:-1})
    const canvas=this.game.canvas
    canvas.tabIndex=0
    canvas.setAttribute('aria-label','Movement game. Focus here to test your Java arrow key controls.')
    const sync=()=>{
      const {x,y}=this.model.position
      this.avatar.setPosition(344+x,344-y)
      canvas.dataset.avatarX=String(x);canvas.dataset.avatarY=String(y)
      canvas.dataset.enabled=String(Boolean(this.model.configuration))
      bridge.dispatchEvent(new CustomEvent('position',{detail:{x,y}}))
    }
    const idle=()=>{this.avatar.anims.stop();this.avatar.setTexture('p2-standing')}
    let moving=false
    const queue=[],pressed=new Set(),observedActions=new Set()
    const cancel=()=>{this.tweens.killAll();this.repeatTimer?.remove();queue.length=0;pressed.clear();observedActions.clear();moving=false;idle()}
    const fall=(landed=()=>{})=>{
      if(this.model.position.y<=0){landed();return}
      this.model.jumping=true
      this.tweens.add({targets:this.model.position,y:0,duration:350,ease:'Quad.In',onUpdate:sync,onComplete:()=>{this.model.jumping=false;sync();landed()}})
    }
    const apply=({detail})=>{
      const previous=this.model.configuration
      const resetY=!previous||previous.initializers.avatarY!==detail.initializers.avatarY
      try{this.model.apply(detail)}catch{return}
      cancel();this.model.jumping=false
      if(resetY||this.model.position.y>0){moving=true;fall(()=>{moving=false;advance()})}
      sync()
    }
    const stop=()=>{cancel();this.model.stop();sync()}
    const focus=()=>canvas.focus({preventScroll:true})
    const advance=()=>{
      if(moving||!this.model.configuration||document.activeElement!==canvas)return
      // Repeat verified actions at the animation cadence, independently of the
      // operating system's key-repeat delay. The most recently held key wins.
      const held=[...pressed].reverse().find(key=>this.model.configuration.actions[bindings[key]]?.enabled)
      const queued=queue.shift()??(held?{key:held,configId:this.model.configuration.configId}:null)
      if(!queued)return
      if(queued.configId!==this.model.configuration?.configId){advance();return}
      const movement=this.model.press(queued.key,bindings)
      this.model.release(queued.key)
      if(!movement){if(queue.length)advance();return}
      moving=true
      const action=this.model.configuration.actions[movement.input]
      if(switchMode)bridge.dispatchEvent(new CustomEvent('case-feedback',{detail:`${movement.input}: ${action.cases.length?action.cases.join(' → '):'no matching case'}.`}))
      const observed=()=>{
        if(this.model.configuration?.configId!==movement.configId||(switchMode&&(!action.credit||observedActions.has(movement.input))))return
        if(switchMode&&movement.input!=='down'&&movement.to.x===movement.from.x&&movement.to.y===movement.from.y)return
        if(switchMode)observedActions.add(movement.input)
        bridge.dispatchEvent(new CustomEvent('observed-movement',{detail:movement}))
      }
      const complete=()=>{moving=false;idle();sync();advance()}
      if(movement.to.y>movement.from.y){
        this.model.position.x=movement.from.x
        // Keep the supplied avatar pose during the verified vertical trajectory.
        this.tweens.add({targets:this.model.position,x:movement.to.x,y:movement.to.y,duration:280,ease:'Quad.Out',onUpdate:sync,onComplete:()=>{observed();fall(complete)}})
      }else if(movement.to.x===movement.from.x){
        sync();observed()
        // Default and net-zero fall-through need a cadence too: completing
        // synchronously would recurse forever while their arrow stays held.
        this.repeatTimer=this.time.delayedCall(180,complete)
      }else{
        // Restore the original walk cadence; Java still decides the step distance.
        this.model.position.x=movement.from.x
        this.avatar.play(`movement-walk-${movement.to.x<movement.from.x?'left':'right'}`,true)
        this.tweens.add({targets:this.model.position,x:movement.to.x,duration:180,ease:'Sine.InOut',onUpdate:sync,onComplete:()=>{observed();complete()}})
      }
    }
    const key=event=>{
      if(document.activeElement!==canvas||event.target!==canvas||!Object.hasOwn(bindings,event.key))return
      event.preventDefault()
      if(event.repeat||pressed.has(event.key)||!this.model.configuration)return
      if(switchMode&&((bindings[event.key]==='down'&&moving)||(bindings[event.key]==='up'&&this.model.jumping)))return
      pressed.add(event.key)
      if(queue.length<32)queue.push({key:event.key,configId:this.model.configuration.configId})
      advance()
    }
    const release=event=>{pressed.delete(event.key);this.model.release(event.key)}
    const blur=()=>{queue.length=0;pressed.clear();this.model.held.clear()}
    canvas.addEventListener('pointerdown',focus);canvas.addEventListener('blur',blur)
    window.addEventListener('keydown',key);window.addEventListener('keyup',release);window.addEventListener('blur',blur)
    bridge.addEventListener('apply-state',apply);bridge.addEventListener('stop',stop)
    this.events.once('shutdown',()=>{
      cancel();canvas.removeEventListener('pointerdown',focus);canvas.removeEventListener('blur',blur)
      window.removeEventListener('keydown',key);window.removeEventListener('keyup',release);window.removeEventListener('blur',blur)
      bridge.removeEventListener('apply-state',apply);bridge.removeEventListener('stop',stop)
    })
    sync();bridge.dispatchEvent(new Event('ready'))
  }
}
