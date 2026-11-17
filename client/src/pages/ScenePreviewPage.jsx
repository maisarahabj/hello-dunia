import PhaserCanvas from '../game/PhaserCanvas.jsx'
import AppLink from '../components/ui/AppLink.jsx'
import { createPhase1Scene } from '../worlds/world-1/level-1/phase-1/Phase1Scene.js'

export default function ScenePreviewPage() {
  return <section className="content-page"><p className="eyebrow">ENGINE TEST / L1P1</p><h1>PHASER CANVAS TEST</h1><p className="muted">Use the activity page for message input, lesson tabs, and hints.</p><div className="scene-frame"><PhaserCanvas sceneFactory={createPhase1Scene} config={config} /></div><AppLink to="/activities/L1P1" className="text-link">Open Input &amp; Output</AppLink></section>
}
const config = { width: 774, height: 741, transparent: true, backgroundColor: undefined }
