import { useEffect, useMemo, useRef, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { heartFill } from '../../../../../shared/healthContract.mjs'

const config = { width: 688, height: 376, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }
const world = ASSETS.worlds.world1.level2.shared
const heartArt = ASSETS.worlds.world1.level3.phase2

function healthScene(Phaser) {
  return class HealthScene extends Phaser.Scene {
    constructor() { super('L3P2') }
    preload() {
      this.load.image('health-sky', world.sky)
      this.load.image('health-ground', world.platformTile)
      this.load.image('health-avatar', ASSETS.shared.characters.platformer.idle)
    }
    create() {
      this.add.image(0, -46, 'health-sky').setOrigin(0).setDisplaySize(688, 688)
      this.add.tileSprite(0, 344, 688, 32, 'health-ground').setOrigin(0).setTileScale(.5)
      this.add.image(344, 344, 'health-avatar').setOrigin(.5, 1).setScale(40 / 66 * 376 / 264)
    }
  }
}

export default function HealthCanvas({ gameState, running }) {
  const sceneFactory = useMemo(() => healthScene, [])
  const [displayHealth, setDisplayHealth] = useState(null)
  const [stopped, setStopped] = useState(null)
  const paused = Boolean(gameState && stopped === gameState.runId)
  const animation = useRef(null)
  useEffect(() => {
    if (!gameState) return
    const { originalHealth, health } = gameState.state
    if (animation.current?.runId !== gameState.runId) animation.current = { runId: gameState.runId, elapsed: 0 }
    const current = animation.current
    if (running) {
      current.elapsed = 1100
      const frame = requestAnimationFrame(() => setDisplayHealth(health))
      return () => cancelAnimationFrame(frame)
    }
    if (paused) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    const elapsed = current.elapsed
    let frame
    const tick = now => {
      current.elapsed = reducedMotion ? 1100 : Math.min(1100, elapsed + now - start)
      const progress = current.elapsed / 1100
      setDisplayHealth(originalHealth + (health - originalHealth) * progress)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [gameState, running, paused])
  const state = gameState?.state
  const health = displayHealth ?? state?.health ?? 0
  const label = Number(health.toFixed(1))
  return <section className="variables-game-preview health-preview" aria-label="Player health game view">
    <PhaserCanvas sceneFactory={sceneFactory} config={config} label="Stationary player in the platformer world" />
    <div className="casting-health-hud" aria-label="Player health">
      <span className="health-value" aria-live="polite">Health {label}%</span>
      <div className="health-hearts" role="img" aria-label={`${label}% health`}>{Array.from({ length: 10 }, (_, index) => <span className="health-heart" key={index}><img src={heartArt.heartEmpty} alt="" /><img src={heartArt.heartFull} alt="" style={{ clipPath: `inset(0 ${(1 - heartFill(health, index)) * 100}% 0 0)` }} /></span>)}</div>
    </div>
    <footer><span>2D CANVAS - GAME VIEW</span><button onClick={() => setStopped(paused ? null : gameState.runId)} disabled={!state}>{paused ? 'RESUME' : 'STOP'}</button></footer>
  </section>
}
