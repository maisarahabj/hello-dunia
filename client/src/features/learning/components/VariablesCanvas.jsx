import { useEffect, useMemo, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createVariablesScene } from '../../../worlds/world-1/level-2/phase-2/Phase2Scene.js'

const config = { width: 688, height: 376, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }

export default function VariablesCanvas({ gameState }) {
  const [bridge] = useState(() => new EventTarget())
  const [ready, setReady] = useState(false)
  const sceneFactory = useMemo(() => Phaser => createVariablesScene(Phaser, bridge), [bridge])
  useEffect(() => {
    const ready = () => setReady(true)
    bridge.addEventListener('ready', ready)
    return () => bridge.removeEventListener('ready', ready)
  }, [bridge])
  useEffect(() => {
    if (ready && gameState) bridge.dispatchEvent(new CustomEvent('apply-state', { detail: gameState.state }))
  }, [ready, bridge, gameState])
  return <section className="variables-game-preview" aria-label="Variables game view">
    <PhaserCanvas sceneFactory={sceneFactory} config={config} label="Java-controlled avatar game" />
    <footer><span>2D CANVAS - GAME VIEW</span><button disabled={!ready} onClick={() => bridge.dispatchEvent(new Event('stop'))}>STOP</button></footer>
  </section>
}
