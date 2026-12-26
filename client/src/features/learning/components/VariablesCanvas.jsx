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
  return <section className="variables-game-preview" aria-label="Avatar coordinate view">
    <PhaserCanvas sceneFactory={sceneFactory} config={config} label="Labelled coordinate grid. Origin at the lower left; X increases right and Y increases upward. Avatar coordinates refer to its feet." />
    <footer><span>COORDINATE VIEW</span><button disabled={!ready} onClick={() => bridge.dispatchEvent(new Event('stop'))}>STOP</button></footer>
  </section>
}
