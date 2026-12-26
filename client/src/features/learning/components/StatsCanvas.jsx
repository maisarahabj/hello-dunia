import { useEffect, useMemo, useRef, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { avatarSceneConfig, createAvatarStatsScene } from '../../../worlds/world-1/shared/avatarStatsScene.js'
import { formatStat, statsHeartFill, statsHud, visibleCoins } from '../../../../../shared/arithmeticContract.mjs'

const heartArt = ASSETS.worlds.world1.level3.phase2
const coinArt = ASSETS.worlds.world1.level4.phase2.coin
const DURATION = 1100

// Shows the configured starting stats until a Java run reports new values.
export default function StatsCanvas({ gameConfig, gameState }) {
  const hud = useMemo(() => statsHud(gameConfig), [gameConfig])
  const sceneFactory = useMemo(() => createAvatarStatsScene('L4P2'), [])
  const [frame, setFrame] = useState({ runId: null, progress: 0 })
  const [stopped, setStopped] = useState(null)
  const elapsed = useRef({ runId: null, time: 0 })
  const runId = gameState?.runId ?? null
  const paused = runId !== null && stopped === runId
  useEffect(() => {
    if (runId === null || paused) return
    if (elapsed.current.runId !== runId) elapsed.current = { runId, time: 0 }
    const current = elapsed.current
    const from = current.time
    const start = performance.now()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let request
    const tick = now => {
      current.time = reducedMotion ? DURATION : Math.min(DURATION, from + Math.max(0, now - start))
      setFrame({ runId, progress: current.time / DURATION })
      if (current.time < DURATION) request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [runId, paused])
  const progress = runId !== null && frame.runId === runId ? frame.progress : 0
  const between = (from, to) => progress === 1 ? to : from + (to - from) * progress
  const health = gameState ? between(hud.health, gameState.state.newHealth) : hud.health
  const coins = Math.round(gameState ? between(hud.coins, gameState.state.newCoins) : hud.coins)
  return <section className="variables-game-preview health-preview stats-preview" aria-label="Player stats game view">
    <PhaserCanvas sceneFactory={sceneFactory} config={avatarSceneConfig} label="Stationary player in the platformer world" />
    <div className="casting-health-hud" aria-label="Player health">
      <span className="health-value">Health {formatStat(health)}</span>
      <div className="health-hearts" aria-hidden="true">{Array.from({ length: hud.heartCount }, (_, index) => <span className="health-heart" key={index}><img src={heartArt.heartEmpty} alt="" /><img src={heartArt.heartFull} alt="" style={{ clipPath: `inset(0 ${(1 - statsHeartFill(health, index)) * 100}% 0 0)` }} /></span>)}</div>
    </div>
    <div className="casting-health-hud stats-coin-hud" aria-label="Player coins">
      <span className="health-value">Coins {formatStat(coins)}</span>
      <div className="health-hearts" aria-hidden="true">{Array.from({ length: visibleCoins(coins, hud.maxCoins) }, (_, index) => <img className="stats-coin" src={coinArt} alt="" key={index} />)}</div>
    </div>
    <p className="sr-only" role="status">{progress === 1 ? `Health is now ${formatStat(health)}. Coins are now ${coins}.` : ''}</p>
    <footer><span>2D CANVAS - GAME VIEW</span><button onClick={() => setStopped(paused ? null : runId)} disabled={runId === null}>{paused ? 'RESUME' : 'STOP'}</button></footer>
  </section>
}
