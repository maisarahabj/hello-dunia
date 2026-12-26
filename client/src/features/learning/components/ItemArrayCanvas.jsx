import { useEffect, useMemo, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { avatarSceneConfig } from '../../../worlds/world-1/shared/avatarStatsScene.js'
import { createItemArrayScene } from '../../../worlds/world-2/level-8/phase-2/ItemArrayScene.js'
import { heartFill } from '../../../../../shared/healthContract.mjs'
import { ammoIconCount } from '../../../../../shared/ammoContract.mjs'
import CanvasActivation from './CanvasActivation.jsx'
const hearts=ASSETS.worlds.world1.level3.phase2
const weapon=`${import.meta.env.BASE_URL}assets/worlds/world-2/level-8/phase-2/invent_gun.png`
export default function ItemArrayCanvas({ gameState, gameConfig, onStop }) {
  const [bridge]=useState(()=>new EventTarget()),[ready,setReady]=useState(false),[assetError,setAssetError]=useState(false)
  const [resetVersion,setResetVersion]=useState(0)
  const [display,setDisplay]=useState({health:gameConfig.hud.initial_health,coins:gameConfig.hud.initial_coins,ammo:gameConfig.hud.initial_ammo})
  const factory=useMemo(()=>createItemArrayScene(bridge,gameConfig),[bridge,gameConfig])
  useEffect(()=>{
    const ready=()=>setReady(true),failed=()=>setAssetError(true),update=e=>setDisplay(e.detail)
    bridge.addEventListener('ready',ready);bridge.addEventListener('asset-error',failed);bridge.addEventListener('items-update',update)
    return()=>{bridge.removeEventListener('ready',ready);bridge.removeEventListener('asset-error',failed);bridge.removeEventListener('items-update',update)}
  },[bridge])
  useEffect(()=>{if(ready&&gameState)bridge.dispatchEvent(new CustomEvent('apply-state',{detail:gameState.state}))},[bridge,ready,gameState])
  return <section className="variables-game-preview health-preview stats-preview ammo-preview item-array-preview" aria-label="Item array game view">
    <PhaserCanvas sceneFactory={factory} config={avatarSceneConfig} label="Indexed item slots, avatar movement, jumping, shooting and pickups"/>
    <div className="casting-health-hud"><span className="health-value">Health {display.health}%</span><div className="health-hearts" aria-hidden="true">{Array.from({length:gameConfig.hud.heart_count},(_,i)=><span className="health-heart" key={i}><img src={hearts.heartEmpty} alt=""/><img src={hearts.heartFull} alt="" style={{clipPath:`inset(0 ${(1-heartFill(display.health,i))*100}% 0 0)`}}/></span>)}</div></div>
    <div className="casting-health-hud stats-coin-hud"><span className="health-value">Coins {display.coins}</span><div className="health-hearts" aria-hidden="true">{Array.from({length:Math.min(display.coins,10)},(_,i)=><img className="stats-coin" src={ASSETS.worlds.world1.level4.phase2.coin} alt="" key={i}/>)}</div></div>
    <div className="casting-health-hud ammo-hud"><span className="health-value">Ammo {display.ammo}</span><div className="health-hearts ammo-guns" aria-hidden="true">{Array.from({length:ammoIconCount(display.ammo)},(_,i)=><svg viewBox="460 190 840 538" key={i}><image href={weapon} width="1729" height="910"/></svg>)}</div></div>
    {assetError&&<p className="execution-error" role="alert">A required item image could not load.</p>}
    <CanvasActivation enabled={ready} revision={`${gameState?.runId??'initial'}:${resetVersion}`}/>
    <footer><span>2D CANVAS - GAME VIEW</span><div><button onClick={()=>{onStop();bridge.dispatchEvent(new Event('reset'));setResetVersion(v=>v+1)}}>RESET GAME</button><button onClick={()=>{onStop();bridge.dispatchEvent(new Event('stop'))}}>STOP</button></div></footer>
  </section>
}
