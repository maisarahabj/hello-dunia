import{useEffect,useMemo,useState}from'react'
import{ASSETS}from'../../../lib/assets.js'
import PhaserCanvas from'../../../game/PhaserCanvas.jsx'
import{avatarSceneConfig}from'../../../worlds/world-1/shared/avatarStatsScene.js'
import{createAmmoScene}from'../../../worlds/world-2/level-7/phase-2/AmmoScene.js'
import{heartFill}from'../../../../../shared/healthContract.mjs'
import{ammoIconCount}from'../../../../../shared/ammoContract.mjs'
import CanvasActivation from'./CanvasActivation.jsx'
const hearts=ASSETS.worlds.world1.level3.phase2
const weapon=`${import.meta.env.BASE_URL}assets/worlds/world-2/level-8/phase-2/invent_gun.png`
export default function AmmoCanvas({gameState,gameConfig,onStop,onPlayback,onFinished}){
 const[bridge]=useState(()=>new EventTarget()),[ready,setReady]=useState(false),[assetError,setAssetError]=useState(false)
 const[display,setDisplay]=useState({ammo:100,values:[],status:''})
 const factory=useMemo(()=>createAmmoScene(bridge,gameConfig.firing.interval_ms),[bridge,gameConfig])
 useEffect(()=>{
  const ready=()=>setReady(true),failed=()=>setAssetError(true),update=e=>{setDisplay(e.detail);onPlayback(e.detail.values.map(v=>`${v}\n`).join(''))},finished=e=>onFinished(e.detail)
  bridge.addEventListener('ready',ready);bridge.addEventListener('asset-error',failed);bridge.addEventListener('ammo-update',update);bridge.addEventListener('ammo-finished',finished)
  return()=>{bridge.removeEventListener('ready',ready);bridge.removeEventListener('asset-error',failed);bridge.removeEventListener('ammo-update',update);bridge.removeEventListener('ammo-finished',finished)}
 },[bridge,onPlayback,onFinished])
 useEffect(()=>{if(ready)bridge.dispatchEvent(gameState?new CustomEvent('apply-state',{detail:gameState.state}):new Event('stop'))},[bridge,ready,gameState])
 return <section className="variables-game-preview health-preview stats-preview ammo-preview" aria-label="Ammunition game view">
  <PhaserCanvas sceneFactory={factory} config={avatarSceneConfig} label="Armed avatar with arrow-key movement, jumping and ammunition playback"/>
  <div className="casting-health-hud"><span className="health-value">Health 45.5%</span><div className="health-hearts" aria-hidden="true">{Array.from({length:10},(_,i)=><span className="health-heart" key={i}><img src={hearts.heartEmpty} alt=""/><img src={hearts.heartFull} alt="" style={{clipPath:`inset(0 ${(1-heartFill(45.5,i))*100}% 0 0)`}}/></span>)}</div></div>
  <div className="casting-health-hud stats-coin-hud"><span className="health-value">Coins 8</span><div className="health-hearts" aria-hidden="true">{Array.from({length:8},(_,i)=><img className="stats-coin" src={ASSETS.worlds.world1.level4.phase2.coin} alt="" key={i}/>)}</div></div>
  <div className="casting-health-hud ammo-hud"><span className="health-value">Ammo {display.ammo}</span><div className="health-hearts ammo-guns" aria-label={`${ammoIconCount(display.ammo)} ammunition icons`}>{Array.from({length:ammoIconCount(display.ammo)},(_,i)=><svg viewBox="460 190 840 538" aria-hidden="true" key={i}><image href={weapon} width="1729" height="910"/></svg>)}</div></div>
  {display.status&&<p className="ammo-status" role="status">{display.status}</p>}
  {assetError&&<p className="execution-error" role="alert">A required ammunition image could not load.</p>}
  <CanvasActivation enabled={Boolean(gameState)} revision={gameState?.runId}/>
  <footer><span>2D CANVAS - GAME VIEW</span><div><button onClick={onStop}>STOP</button></div></footer>
 </section>
}
