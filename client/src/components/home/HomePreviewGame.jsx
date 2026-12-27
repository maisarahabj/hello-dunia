import { HOMEPAGE_ASSETS } from '../../lib/homepageAssets.js'
import CanvasActivation from '../../features/learning/components/CanvasActivation.jsx'
import { useEffect, useMemo, useState } from 'react'
import PhaserCanvas from '../../game/PhaserCanvas.jsx'
import { createHomePreviewScene } from '../../game/homepage/HomePreviewScene.js'
import { avatarSceneConfig } from '../../worlds/world-1/shared/avatarStatsScene.js'
import { ASSETS } from '../../lib/assets.js'
import { heartFill } from '../../../../shared/healthContract.mjs'
const config = { array: { initial_values: [] }, hud: { initial_health: 45.5, initial_coins: 8, initial_ammo: 100 }, firing: { interval_ms: 100, ammo_decrease_per_bullet: 1 }, pickups: {} }
const keys = [['ArrowUp','↑','JUMP'],['ArrowLeft','←','LEFT'],['ArrowRight','→','RIGHT'],['Space','SPACEBAR','SHOOT BULLETS']]
export default function HomePreviewGame() {
 const [bridge]=useState(()=>new EventTarget()),[focused,setFocused]=useState(false),[error,setError]=useState(false),[ready,setReady]=useState(false),[hud,setHud]=useState({health:45.5,coins:8,ammo:100})
 const factory=useMemo(()=>createHomePreviewScene(bridge,config),[bridge])
 useEffect(()=>{const failed=()=>setError(true),loaded=()=>setReady(true),update=e=>setHud(e.detail);bridge.addEventListener('items-update',update);bridge.addEventListener('asset-error',failed);bridge.addEventListener('ready',loaded);return()=>{bridge.removeEventListener('items-update',update);bridge.removeEventListener('asset-error',failed);bridge.removeEventListener('ready',loaded)}},[bridge])
 function control(event,code,down){event.preventDefault();const canvas=event.currentTarget.closest('.home-preview-game').querySelector('canvas');if(!canvas)return;if(down){event.currentTarget.setPointerCapture?.(event.pointerId);canvas.focus({preventScroll:true})}canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='Space'?' ':code,bubbles:true,cancelable:true}))}
 return <section className="home-preview-game" aria-label="Try the game you will build" onFocusCapture={()=>setFocused(true)} onBlurCapture={()=>setFocused(false)}>
  <PhaserCanvas sceneFactory={factory} config={avatarSceneConfig} label="Playable platformer preview. Click to focus, Left and right arrows to move, up arrow to jump, Spacebar to shoot."/>
  <div className="home-preview-hud"><span>Health {hud.health}%</span><div aria-hidden="true">{Array.from({length:10},(_,i)=><span className="home-preview-heart" key={i}><img src={ASSETS.worlds.world1.level3.phase2.heartEmpty} alt=""/><img src={ASSETS.worlds.world1.level3.phase2.heartFull} alt="" style={{clipPath:`inset(0 ${(1-heartFill(hud.health,i))*100}% 0 0)`}}/></span>)}</div><span>Coins {hud.coins}</span><div aria-hidden="true">{Array.from({length:8},(_,i)=><img className="home-preview-coin" key={i} src={ASSETS.worlds.world1.level4.phase2.coin} alt=""/>)}</div><span>Ammo {hud.ammo}</span><div className="home-preview-ammo" aria-hidden="true">{Array.from({length:10},(_,i)=><img src={HOMEPAGE_ASSETS.ammo} alt="" key={i} style={{opacity:hud.ammo>i*10?1:.2}}/>)}</div></div>
  {error&&<p className="home-preview-game-error" role="alert">The game artwork could not load. Refresh to try again.</p>}
  <CanvasActivation enabled={ready}/>
  <footer>{keys.map(([code,key,label])=><button className="home-preview-key" key={code} aria-label={label} onPointerDown={e=>control(e,code,true)} onPointerUp={e=>control(e,code,false)} onPointerCancel={e=>control(e,code,false)} onKeyDown={e=>{if(e.key==='Enter')control(e,code,true)}} onKeyUp={e=>{if(e.key==='Enter')control(e,code,false)}}><kbd className={code==='Space'?'space-key':undefined}><span>{key}</span></kbd><span>{label}</span></button>)}<button className="home-preview-stop" onClick={()=>{bridge.dispatchEvent(new Event('stop'));document.activeElement?.blur()}}>STOP</button></footer>
  <span className="sr-only" role="status">{focused?'Game controls active':'Click the game to activate keyboard controls'}</span>
 </section>
}
