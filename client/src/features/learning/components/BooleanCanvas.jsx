import { useEffect, useMemo, useRef, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { avatarSceneConfig } from '../../../worlds/world-1/shared/avatarStatsScene.js'
import { createBooleanScene } from '../../../worlds/world-2/level-5/phase-2/BooleanScene.js'
import { BOOLEAN_INITIAL } from '../../../../../shared/booleanContract.mjs'
import { heartFill } from '../../../../../shared/healthContract.mjs'

const hearts = ASSETS.worlds.world1.level3.phase2
export default function BooleanCanvas({ gameState, onStop }) {
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => createBooleanScene(bridge), [bridge])
  const [ready, setReady] = useState(false)
  const [assetError, setAssetError] = useState(false)
  const [health, setHealth] = useState(45.5)
  const current = useRef(45.5)
  useEffect(() => {
    const ready = () => setReady(true)
    const fail = () => setAssetError(true)
    bridge.addEventListener('ready', ready); bridge.addEventListener('asset-error', fail)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('asset-error', fail) }
  }, [bridge])
  useEffect(() => { if (ready) bridge.dispatchEvent(new CustomEvent('apply-state', { detail: gameState?.state ?? BOOLEAN_INITIAL })) }, [bridge, ready, gameState])
  useEffect(() => {
    let request
    const state = gameState?.state ?? BOOLEAN_INITIAL
    if (state.isAlive) {
      current.current = 45.5
      request = requestAnimationFrame(() => setHealth(45.5))
    } else {
      const from = current.current, started = performance.now()
      const tick = now => {
        const progress = Math.min(1, Math.max(0, now - started) / 1000)
        current.current = from * (1 - progress)
        setHealth(current.current)
        if (progress < 1) request = requestAnimationFrame(tick)
      }
      request = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(request)
  }, [gameState])
  return <section className="variables-game-preview health-preview stats-preview" aria-label="Boolean player game view">
    <PhaserCanvas sceneFactory={sceneFactory} config={avatarSceneConfig} label="Stationary player controlled by Java boolean values" />
    <div className="casting-health-hud" aria-label="Player health"><span className="health-value">Health {Number(health.toFixed(1))}%</span><div className="health-hearts" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <span className="health-heart" key={index}><img src={hearts.heartEmpty} alt="" /><img src={hearts.heartFull} alt="" style={{ clipPath: `inset(0 ${(1 - heartFill(health, index)) * 100}% 0 0)` }} /></span>)}</div></div>
    <div className="casting-health-hud stats-coin-hud" aria-label="Player coins"><span className="health-value">Coins 8</span><div className="health-hearts" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <img className="stats-coin" src={ASSETS.worlds.world1.level4.phase2.coin} alt="" key={index} />)}</div></div>
    {assetError && <p className="execution-error" role="alert">A required shared avatar image could not load. Refresh to retry.</p>}
    <footer><span>2D CANVAS - GAME VIEW</span><button onClick={onStop}>STOP</button></footer>
  </section>
}
