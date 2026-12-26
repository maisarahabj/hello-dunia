import CanvasActivation from './CanvasActivation.jsx'
import { useEffect, useMemo, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { avatarSceneConfig } from '../../../worlds/world-1/shared/avatarStatsScene.js'
import { createMovementScene } from '../../../worlds/world-2/level-6/phase-2/MovementScene.js'
import { heartFill } from '../../../../../shared/healthContract.mjs'
const hearts=ASSETS.worlds.world1.level3.phase2
export default function MovementCanvas({gameState,gameConfig,onStop,onObserved,onFeedback}){
  const [bridge]=useState(()=>new EventTarget())
  const bindings=gameConfig.input.bindings
  const switchMode=gameConfig.scene_key==='avatar_switch_movement'
  const sceneFactory=useMemo(()=>createMovementScene(bridge,bindings,{switchMode}),[bridge,bindings,switchMode])
  const [ready,setReady]=useState(false),[assetError,setAssetError]=useState(false)
  const [position,setPosition]=useState({x:0,y:0})
  useEffect(()=>{
    const ready=()=>setReady(true),fail=()=>setAssetError(true),position=e=>setPosition(e.detail),observed=e=>onObserved(e.detail),feedback=e=>onFeedback?.(e.detail)
    bridge.addEventListener('case-feedback',feedback);bridge.addEventListener('ready',ready);bridge.addEventListener('asset-error',fail);bridge.addEventListener('position',position);bridge.addEventListener('observed-movement',observed)
    return()=>{bridge.removeEventListener('case-feedback',feedback);bridge.removeEventListener('ready',ready);bridge.removeEventListener('asset-error',fail);bridge.removeEventListener('position',position);bridge.removeEventListener('observed-movement',observed)}
  },[bridge,onObserved,onFeedback])
  useEffect(()=>{if(ready)bridge.dispatchEvent(gameState?new CustomEvent('apply-state',{detail:gameState.state}):new Event('stop'))},[bridge,ready,gameState])
  return <section className="variables-game-preview health-preview stats-preview movement-preview" aria-label={switchMode?"Switch movement game view":"If else movement game view"}>
    <PhaserCanvas sceneFactory={sceneFactory} config={avatarSceneConfig} label="Java conditional movement platformer"/>
    <div className="casting-health-hud"><span className="health-value">Health 45.5%</span><div className="health-hearts" aria-hidden="true">{Array.from({length:10},(_,i)=><span className="health-heart" key={i}><img src={hearts.heartEmpty} alt=""/><img src={hearts.heartFull} alt="" style={{clipPath:`inset(0 ${(1-heartFill(45.5,i))*100}% 0 0)`}}/></span>)}</div></div>
    <div className="casting-health-hud stats-coin-hud"><span className="health-value">Coins 8</span><div className="health-hearts" aria-hidden="true">{Array.from({length:8},(_,i)=><img className="stats-coin" src={ASSETS.worlds.world1.level4.phase2.coin} alt="" key={i}/>)}</div></div>
    <div className="movement-coordinates">avatarX: {Number(position.x.toFixed(1))} · avatarY: {Number(position.y.toFixed(1))}</div>
    {assetError&&<p className="execution-error" role="alert">A required shared avatar image could not load.</p>}
    <CanvasActivation enabled={Boolean(gameState)} revision={gameState?.runId}/>
    <footer><span>2D CANVAS - GAME VIEW</span><button onClick={onStop}>STOP</button></footer>
  </section>
}
