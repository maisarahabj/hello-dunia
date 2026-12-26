import{ASSETS}from'../../../../lib/assets.js'
import{loadPhase2Avatar,preparePhase2Avatar}from'../../../../game/phase2Avatar.js'
import{AmmoPlayback}from'../../../../../../shared/ammoContract.mjs'
const art=ASSETS.worlds.world1.level2.shared
export const createAmmoScene=(bridge,interval=100)=>Phaser=>class AmmoScene extends Phaser.Scene{
 constructor(){super('L7P2')}
 preload(){
  this.load.image('ammo-sky',art.sky);this.load.image('ammo-ground',art.platformTile)
  loadPhase2Avatar(this,{armedWalking:true})
  this.load.image('ammo-bullet',`${import.meta.env.BASE_URL}assets/shared/characters/avatar/gun/bullet.png`)
  this.load.on('loaderror',()=>{this.failed=true;bridge.dispatchEvent(new Event('asset-error'))})
 }
 create(){
  if(this.failed)return
  this.model=new AmmoPlayback();this.bullets=new Set();this.pressed=false;this.held=new Set();this.facing='right';this.jumping=false
  this.add.image(0,-46,'ammo-sky').setOrigin(0).setDisplaySize(688,688)
  this.add.tileSprite(0,344,688,32,'ammo-ground').setOrigin(0).setTileScale(.5)
  const scale=preparePhase2Avatar(this,{armedWalking:true})*376/264
  this.avatar=this.add.sprite(344,344,'p2-armedRight').setOrigin(.5,1).setScale(scale)
  for(const direction of ['left','right'])this.anims.create({key:`ammo-walk-${direction}`,frames:[2,3,4,5].map(frame=>({key:`p2-armed-walk-${direction}-${frame}`})),frameRate:12,repeat:-1})
  const canvas=this.game.canvas;canvas.tabIndex=0;canvas.setAttribute('aria-label','Ammo game. Focus here. Hold Left or Right to move, Up to jump, and Space to fire.')
  const pause=()=>{this.pressed=false;this.fireTimer?.remove();this.fireTimer=null}
  const idle=()=>{this.avatar.anims.stop();this.avatar.setTexture(this.facing==='left'?'p2-armedLeft':'p2-armedRight')}
  const releaseControls=()=>{pause();this.held.clear();idle()}
  const clear=()=>{releaseControls();this.tweens.killAll();this.jumping=false;this.facing='right';this.avatar.setPosition(344,344);idle();for(const bullet of this.bullets)bullet.destroy();this.bullets.clear()}
  const sync=()=>{canvas.dataset.ammo=String(this.model.ammo);canvas.dataset.shots=String(this.model.index);canvas.dataset.enabled=String(Boolean(this.model.state));bridge.dispatchEvent(new CustomEvent('ammo-update',{detail:{ammo:this.model.ammo,values:[...this.model.output],status:this.model.ammo===0?'Out of ammo!':this.model.state&&this.model.index===this.model.state.values.length?'Loop finished.':''}}))}
  const shoot=()=>{
   if(document.activeElement!==canvas){pause();return}
   const shot=this.model.fire();if(!shot){pause();return}
   this.firstShot??=performance.now()
   const direction=this.facing==='left'?-1:1
   const bullet=this.add.image(this.avatar.x+25*direction,this.avatar.y-this.avatar.displayHeight*.52,'ammo-bullet').setDisplaySize(34,14).setFlipX(direction<0)
   this.bullets.add(bullet);this.tweens.add({targets:bullet,x:direction<0?-42:730,duration:700,ease:'Linear',onComplete:()=>{this.bullets.delete(bullet);bullet.destroy()}})
   sync()
   if(shot.finished){pause();if(shot.missionId)bridge.dispatchEvent(new CustomEvent('ammo-finished',{detail:{configId:shot.configId,count:shot.index,elapsedMs:performance.now()-this.firstShot}}))}
  }
  const apply=({detail})=>{clear();this.firstShot=null;try{this.model.apply(detail)}catch{this.model.stop()}sync()}
  const stop=()=>{clear();this.firstShot=null;this.model.stop();sync()}
  const focus=()=>canvas.focus({preventScroll:true})
  this.stepControls=delta=>{
   if(document.activeElement!==canvas||!this.model.state)return
   const direction=Number(this.held.has('ArrowRight'))-Number(this.held.has('ArrowLeft'))
   if(direction){this.facing=direction<0?'left':'right';this.avatar.x=Phaser.Math.Clamp(this.avatar.x+direction*180*Math.min(delta,50)/1000,40,648);this.avatar.play(`ammo-walk-${this.facing}`,true)}else idle()
   if(this.held.has('ArrowUp')&&!this.jumping){this.jumping=true;this.tweens.add({targets:this.avatar,y:294,duration:280,ease:'Quad.easeOut',onComplete:()=>this.tweens.add({targets:this.avatar,y:344,duration:350,ease:'Quad.easeIn',onComplete:()=>{this.jumping=false}})})}
   canvas.dataset.avatarX=String(this.avatar.x);canvas.dataset.avatarY=String(this.avatar.y)
  }
  const key=e=>{
   if(document.activeElement!==canvas||e.target!==canvas||!this.model.state)return
   const code=e.code||e.key
   if(['ArrowLeft','ArrowRight','ArrowUp'].includes(code)){e.preventDefault();this.held.add(code);return}
   if(!['Space',' '].includes(code))return
   e.preventDefault();if(e.repeat||this.pressed||!this.model.state)return
   this.pressed=true;shoot()
   if(this.pressed)this.fireTimer=this.time.addEvent({delay:interval,loop:true,callback:shoot})
  }
  const release=e=>{this.held.delete(e.code||e.key);if(e.code==='Space'||e.key===' ')pause()}
  canvas.addEventListener('pointerdown',focus);canvas.addEventListener('blur',releaseControls)
  window.addEventListener('keydown',key);window.addEventListener('keyup',release);window.addEventListener('blur',releaseControls)
  bridge.addEventListener('apply-state',apply);bridge.addEventListener('stop',stop)
  this.events.once('shutdown',()=>{clear();canvas.removeEventListener('pointerdown',focus);canvas.removeEventListener('blur',releaseControls);window.removeEventListener('keydown',key);window.removeEventListener('keyup',release);window.removeEventListener('blur',releaseControls);bridge.removeEventListener('apply-state',apply);bridge.removeEventListener('stop',stop)})
  sync();bridge.dispatchEvent(new Event('ready'))
 }
 update(_time,delta){this.stepControls?.(delta)}
}
