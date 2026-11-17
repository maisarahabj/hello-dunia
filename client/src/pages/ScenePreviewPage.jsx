import { useEffect, useState } from 'react'
import PhaserCanvas from '../game/PhaserCanvas.jsx'
import AppLink from '../components/ui/AppLink.jsx'

export default function ScenePreviewPage() {
  const [sceneFactory, setSceneFactory] = useState(null)
  useEffect(() => {
    let alive = true
    import('../worlds/world-1/level-1/phase-1/Phase1Scene.js')
      .then(module => { if (alive) setSceneFactory(() => module.createPhase1Scene) })
    return () => { alive = false }
  }, [])
  return <section className="content-page"><p className="eyebrow">ENGINE TEST / L1P1</p><h1>PHASER CANVAS TEST</h1><p className="muted">This is a geometric test scene only. It verifies that React can mount and dispose of Phaser; it is not a finished learning activity.</p><div className="scene-frame">{sceneFactory ? <PhaserCanvas sceneFactory={sceneFactory} /> : <p className="loading">Loading the engine…</p>}</div><p className="muted">Actual scenes and transparent PNG assets will be added in World 1 → Level 1 → Phase 1.</p><AppLink className="text-link" to="/">Back to overview</AppLink></section>
}
