import { createGreenhouseScene } from '../../game/homepage/GreenhouseScene.js'
import PhaserCanvas from '../../game/PhaserCanvas.jsx'

// The React stage already scales the canvas. Phaser NONE avoids scaling it twice.
const config = { width: 774, height: 741, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }
export default function Greenhouse() {
  return <div className="greenhouse"><PhaserCanvas sceneFactory={createGreenhouseScene} config={config} label="Interactive greenhouse" /></div>
}
