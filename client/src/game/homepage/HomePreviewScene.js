import { ASSETS } from '../../lib/assets.js'
import { loadPhase2Avatar, preparePhase2Avatar } from '../phase2Avatar.js'
import { ItemArrayGame } from '../../../../shared/itemArrayContract.mjs'
const art = ASSETS.worlds.world1.level2.shared
export const createHomePreviewScene = (bridge, config) => Phaser => class ItemArrayScene extends Phaser.Scene {
  constructor() { super('homepage-preview') }
  preload() {
    this.load.image('items-sky', art.sky); this.load.image('items-ground', art.platformTile)
    loadPhase2Avatar(this, { armedWalking: true })
    this.load.image('items-bullet', `${import.meta.env.BASE_URL}assets/shared/characters/avatar/gun/bullet.png`)
    this.load.svg('items-heart', ASSETS.worlds.world1.level3.phase2.heartFull, { width: 64, height: 64 })
    this.load.image('items-coin', `${import.meta.env.BASE_URL}assets/worlds/world-2/level-8/phase-2/coin.png`)
    this.load.image('items-weapon', `${import.meta.env.BASE_URL}assets/worlds/world-2/level-8/phase-2/invent_gun.png`)
    this.load.on('loaderror', () => { this.failed = true; bridge.dispatchEvent(new Event('asset-error')) })
  }
  create() {
    if (this.failed) return
    this.model = new ItemArrayGame(config); this.bullets = new Set(); this.slots = []; this.held = new Set(); this.facing = 'right'; this.jumping = false
    this.add.image(0,-46,'items-sky').setOrigin(0).setDisplaySize(688,688)
    this.add.tileSprite(0,344,688,32,'items-ground').setOrigin(0).setTileScale(.5)
    const scale = preparePhase2Avatar(this,{armedWalking:true}) * 376 / 264
    this.avatar = this.add.sprite(344,344,'p2-armedRight').setOrigin(.5,1).setScale(scale)
    this.textures.get('items-weapon').add('pickup',0,460,190,840,538)
    for (const direction of ['left','right']) this.anims.create({key:`items-walk-${direction}`,frames:[2,3,4,5].map(frame=>({key:`p2-armed-walk-${direction}-${frame}`})),frameRate:12,repeat:-1})
    const canvas=this.game.canvas;canvas.tabIndex=0;canvas.setAttribute('aria-label','Item array game. Click to activate. W jumps, A moves left, D moves right. Space fires.')
    const idle=()=>{this.avatar.anims.stop();this.avatar.setTexture(this.facing==='left'?'p2-armedLeft':'p2-armedRight')}
    const pause=()=>{this.pressed=false;this.fireTimer?.remove();this.fireTimer=null}
    const releaseControls=()=>{pause();this.held.clear();idle()}
    const sync=()=>{
      canvas.dataset.avatarX=String(this.avatar.x);canvas.dataset.avatarY=String(this.avatar.y);canvas.dataset.ammo=String(this.model.ammo);canvas.dataset.health=String(this.model.health);canvas.dataset.coins=String(this.model.coins);canvas.dataset.items=JSON.stringify(this.model.items);canvas.dataset.collected=JSON.stringify([...this.model.collected]);canvas.dataset.bullets=String(this.bullets.size)
      bridge.dispatchEvent(new CustomEvent('items-update',{detail:{health:this.model.health,coins:this.model.coins,ammo:this.model.ammo}}))
    }
    const spawn=()=>{
      for(const slot of this.slots){slot.sprite?.destroy();slot.label.destroy();slot.marker.destroy()}
      this.slots=this.model.items.map((item,index)=>{
        const x=178+index*75
        const label=this.add.text(x,286,String(index),{fontFamily:'monospace',fontSize:'16px',color:'#193b46'}).setOrigin(.5)
        const marker=this.add.rectangle(x,321,36,32,0xffffff,item?0:.15).setStrokeStyle(1,0x467f89,.5)
        const sprite=item?this.add.image(x,320,`items-${item}`,item==='weapon'?'pickup':undefined).setDisplaySize(item==='weapon'?42:28,item==='weapon'?27:28):null
        return {sprite,label,marker,index}
      })
    }
    const reset=()=>{
      releaseControls();this.tweens.killAll();this.jumping=false;this.facing='right';this.avatar.setPosition(344,344);idle()
      for(const bullet of this.bullets)bullet.destroy();this.bullets.clear();this.model.reset();spawn();sync()
    }
    const shoot=()=>{
      if(document.activeElement!==canvas||!this.model.fire()){pause();return}
      const direction=this.facing==='left'?-1:1
      const bullet=this.add.image(this.avatar.x+25*direction,this.avatar.y-this.avatar.displayHeight*.52,'items-bullet').setDisplaySize(34,14).setFlipX(direction<0)
      this.bullets.add(bullet);this.tweens.add({targets:bullet,x:direction<0?-42:730,duration:700,ease:'Linear',onComplete:()=>{this.bullets.delete(bullet);bullet.destroy();sync()}})
      sync();if(this.model.ammo===0)pause()
    }
    const apply=({detail})=>{this.model.apply(detail);reset()}
    const stop=()=>releaseControls()
    const focus=()=>canvas.focus({preventScroll:true})
    this.stepControls=delta=>{
      if(document.activeElement!==canvas)return
      const direction=Number(this.held.has('ArrowRight'))-Number(this.held.has('ArrowLeft'))
      if(direction){this.facing=direction<0?'left':'right';this.avatar.x=Phaser.Math.Clamp(this.avatar.x+direction*180*Math.min(delta,50)/1000,40,648);this.avatar.play(`items-walk-${this.facing}`,true)}else idle()
      if(this.held.has('ArrowUp')&&!this.jumping){this.jumping=true;this.tweens.add({targets:this.avatar,y:274,duration:280,ease:'Quad.easeOut',onComplete:()=>this.tweens.add({targets:this.avatar,y:344,duration:350,ease:'Quad.easeIn',onComplete:()=>{this.jumping=false}})})}
      for(const slot of this.slots)if(slot.sprite&&Phaser.Geom.Intersects.RectangleToRectangle(this.avatar.getBounds(),slot.sprite.getBounds())&&this.model.collect(slot.index)){slot.sprite.destroy();slot.sprite=null;slot.marker.setFillStyle(0xffffff,.15);sync()}
      canvas.dataset.avatarX=String(this.avatar.x);canvas.dataset.avatarY=String(this.avatar.y)
    }
    const key=e=>{
      if(document.activeElement!==canvas||e.target!==canvas)return
      const code=({KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp'})[e.code]||e.code||e.key
      if(['ArrowLeft','ArrowRight','ArrowUp'].includes(code)){e.preventDefault();this.held.add(code);return}
      if(!['Space',' '].includes(code))return
      e.preventDefault();if(e.repeat||this.pressed)return
      this.pressed=true;shoot();if(this.pressed)this.fireTimer=this.time.addEvent({delay:config.firing.interval_ms,loop:true,callback:shoot})
    }
    const release=e=>{this.held.delete(({KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp'})[e.code]||e.code||e.key);if(e.code==='Space'||e.key===' ')pause()}
    const visibility=()=>{if(document.hidden)releaseControls()}
    canvas.addEventListener('pointerdown',focus);canvas.addEventListener('blur',releaseControls)
    window.addEventListener('keydown',key);window.addEventListener('keyup',release);window.addEventListener('blur',releaseControls);document.addEventListener('visibilitychange',visibility)
    bridge.addEventListener('apply-state',apply);bridge.addEventListener('reset',reset);bridge.addEventListener('stop',stop)
    this.events.once('shutdown',()=>{
      releaseControls();this.tweens.killAll();for(const b of this.bullets)b.destroy();this.bullets.clear()
      canvas.removeEventListener('pointerdown',focus);canvas.removeEventListener('blur',releaseControls);window.removeEventListener('keydown',key);window.removeEventListener('keyup',release);window.removeEventListener('blur',releaseControls);document.removeEventListener('visibilitychange',visibility)
      bridge.removeEventListener('apply-state',apply);bridge.removeEventListener('reset',reset);bridge.removeEventListener('stop',stop)
    })
    reset();bridge.dispatchEvent(new Event('ready'))
  }
  update(_time,delta){this.stepControls?.(delta)}
}
