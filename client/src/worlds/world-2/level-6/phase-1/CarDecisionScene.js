import { createRoutePlayback } from '../../shared/routePlayback.js'
import { COLOURS } from './trafficLogic.js'
import { CAR_START, DECISION_BOARD, carDecisionPlan, decisionCarFacing } from './carDecisionBoard.js'
const root='/assets/worlds/world-2/level-6/phase-1/'
export function createCarDecisionScene(Phaser,bridge){
 return class CarDecisionScene extends Phaser.Scene {
  constructor(){super('car-decision')}
  preload(){
   this.load.image('decision-board',root+'l6_bg.png')
   for(const colour of COLOURS)for(const facing of ['left','right','back'])this.load.image(`car-${colour}-${facing}`,`${root}car/car_${colour}_${colour==='green'&&facing==='back'?'left':facing}.png`)
   this.load.on('loaderror',()=>{this.failed=true;bridge.dispatchEvent(new Event('asset-error'))})
  }
  create(){
   if(this.failed)return
   this.cameras.main.setOrigin(0,0).setZoom(2).setScroll(0,0)
   this.add.image(0,DECISION_BOARD.top,'decision-board').setOrigin(0).setDisplaySize(DECISION_BOARD.width,DECISION_BOARD.height)
   const car=this.add.image(...CAR_START,'car-white-right').setOrigin(.5,.85).setDepth(5)
   const fit=()=>car.setDisplaySize(64,64*car.frame.realHeight/car.frame.realWidth)
   fit()
   const canvas=this.game.canvas,reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
   let busy=false,colour='white'
   const sync=()=>{canvas.dataset.carX=String(car.x);canvas.dataset.carY=String(car.y);canvas.dataset.carTexture=car.texture.key}
   const playback=createRoutePlayback(this,bridge,()=>{busy=false;car.setPosition(...CAR_START).setTexture(`car-${colour}-right`);fit();canvas.dataset.carArrived='false';canvas.dataset.carCheck='';sync()})
   const select=({detail})=>{
    if(busy)return
    const steps=carDecisionPlan(detail)
    busy=true;colour=detail.colour
    const run=playback.begin()
    car.setPosition(...CAR_START).setTexture(`car-${colour}-right`);fit();sync()
    canvas.dataset.carColour=colour;canvas.dataset.carArrived='false'
    const next=index=>{
     if(!playback.isCurrent(run))return
     const step=steps[index]
     if(step.kind==='arrived'){busy=false;playback.finish();canvas.dataset.carArrived='true';bridge.dispatchEvent(new CustomEvent('arrived',{detail}));return}
     if(step.kind==='check'){
      canvas.dataset.carCheck=step.branch;canvas.dataset.carState=step.state
      bridge.dispatchEvent(new CustomEvent('condition',{detail:step}))
      this.time.delayedCall(reduced?60:step.duration,()=>next(index+1));return
     }
     const facing=decisionCarFacing([car.x,car.y],step.point)
     car.setTexture(`car-${colour}-${facing}`);fit();sync();canvas.dataset.carFacing=facing
     this.tweens.add({targets:car,x:step.point[0],y:step.point[1],duration:reduced?45:Math.max(140,Math.hypot(step.point[0]-car.x,step.point[1]-car.y)*4),ease:'Linear',onUpdate:sync,onComplete:()=>next(index+1)})
    }
    next(0)
   }
   bridge.addEventListener('select-car',select)
   this.events.once('shutdown',()=>{bridge.removeEventListener('select-car',select);this.tweens.killAll();this.time.removeAllEvents()})
   sync();bridge.dispatchEvent(new Event('ready'))
  }
 }
}
