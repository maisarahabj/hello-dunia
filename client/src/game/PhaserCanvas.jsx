import { useEffect, useRef, useState } from 'react'
import { createGameConfig } from './createGame.js'

export default function PhaserCanvas({ sceneFactory }) {
  const mountRef = useRef(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let disposed = false
    let game
    async function start() {
      try {
        const mod = await import('phaser')
        const Phaser = mod.default ?? mod
        if (disposed || !mountRef.current) return
        const scene = sceneFactory(Phaser)
        game = new Phaser.Game(createGameConfig(Phaser, mountRef.current, scene))
      } catch (err) {
        if (!disposed) setError(err.message || String(err))
      }
    }
    if (sceneFactory) start()
    return () => { disposed = true; game?.destroy(true) }
  }, [sceneFactory])
  return <div className="game-mount" ref={mountRef} role="img" aria-label="Phaser preview canvas">{error && <p className="game-error">Canvas failed: {error}</p>}</div>
}
