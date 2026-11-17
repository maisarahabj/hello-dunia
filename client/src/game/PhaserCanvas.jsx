import { useEffect, useRef, useState } from 'react'
import { createGameConfig } from './createGame.js'

export default function PhaserCanvas({ sceneFactory, config, label = 'Phaser preview canvas' }) {
  const mountRef = useRef(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let disposed = false
    let game
    async function start() {
      try {
        const mod = await import('phaser')
        const Phaser = mod.default ?? mod
        await document.fonts.ready
        if (disposed || !mountRef.current) return
        const scene = sceneFactory(Phaser)
        game = new Phaser.Game({ ...createGameConfig(Phaser, mountRef.current, scene), ...config })
      } catch (err) {
        if (!disposed) setError(err.message || String(err))
      }
    }
    if (sceneFactory) start()
    return () => { disposed = true; game?.destroy(true) }
  }, [sceneFactory, config])
  return <div className="game-mount" ref={mountRef} role="group" aria-label={label}>{error && <p className="game-error" role="alert">Canvas failed: {error}</p>}</div>
}
