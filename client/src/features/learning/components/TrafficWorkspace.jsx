import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { ASSETS } from '../../../lib/assets.js'
import { createTrafficScene } from '../../../worlds/world-2/level-6/phase-1/Phase1Scene.js'
import { COLOURS, BRANCHES, evaluateCar, creditArrival } from '../../../worlds/world-2/level-6/phase-1/trafficLogic.js'
import { completeTraffic } from '../../../services/progressService.js'

const config = { width: 1702, height: 1514, transparent: true, backgroundColor: undefined, pixelArt: false, render: { pixelArt: false, antialias: true, roundPixels: false }, scale: { mode: 0, autoCenter: 0 } }
const positions = [[418, 16], [499, 19], [583, 20], [421, 81], [496, 80], [580, 80], [421, 149], [502, 149]]

function TrafficSnippet({ colour, check }) {
  return <code>
    <span className="traffic-code-line traffic-input"><span className="pseudo-variable">car</span> = <span className={`pseudo-colour colour-${colour}`}>{colour}</span></span>
    <span className="traffic-code-line traffic-condition">{check.index === 3 ? <b>else</b> : <><b>{check.index === 0 ? 'if' : 'else if'}</b> (<span className="pseudo-variable">car</span> == <span className={`pseudo-colour colour-${check.branch}`}>{check.branch}</span>)</>}</span>
    <span className={`traffic-code-line traffic-enter ${check.state === 'false' ? 'is-skipped' : ''}`}>{'  '}car.<span className="pseudo-action">enter</span>;</span>
    <span className={`traffic-check-status state-${check.state}`}>{check.state === 'false' ? 'FALSE · CHECK NEXT' : ['true', 'executed'].includes(check.state) ? 'MATCH · ENTER' : 'CHECKING…'}</span>
    <span className="traffic-pseudocode-label">PSEUDOCODE</span>
  </code>
}

export default function TrafficWorkspace({ gameConfig, preview, completed, onStateChange }) {
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => Phaser => createTrafficScene(Phaser, bridge), [bridge])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const arrivals = useRef([])
  const [colour, setColour] = useState('white')
  const [check, setCheck] = useState({ branch: 'blue', index: 0, state: 'pending' })
  const [saveStatus, setSaveStatus] = useState(completed ? 'saved' : '')
  const saving = useRef(false)
  const saved = useRef(completed)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    const ready = () => setReady(true)
    const fail = () => { setError('A traffic asset could not load. Refresh to retry.'); setReady(false) }
    const condition = ({ detail }) => setCheck(detail)
    const arrived = ({ detail }) => {
      busyRef.current = false; setBusy(false)
      arrivals.current = creditArrival(arrivals.current, detail, true)
      const complete = BRANCHES.every(branch => arrivals.current.some(item => item.branch === branch))
      onStateChange({ complete: complete || saved.current, persisted: Boolean(saved.current && !preview) })
      if (!complete || preview || saved.current || saving.current) return
      saving.current = true; setSaveStatus('saving')
      completeTraffic(arrivals.current.map(item => item.colour)).then(() => {
        saved.current = true
        if (alive) { setSaveStatus('saved'); onStateChange({ complete: true, persisted: true }) }
      }).catch(error => { if (alive) { setSaveStatus('error'); setError(error.message) } }).finally(() => { saving.current = false })
    }
    bridge.addEventListener('ready', ready); bridge.addEventListener('arrived', arrived); bridge.addEventListener('condition', condition); bridge.addEventListener('asset-error', fail)
    return () => { alive = false; bridge.removeEventListener('ready', ready); bridge.removeEventListener('arrived', arrived); bridge.removeEventListener('condition', condition); bridge.removeEventListener('asset-error', fail) }
  }, [bridge, onStateChange, preview])
  function select(value) {
    if (!ready || busyRef.current) return
    try {
      const result = evaluateCar(value, gameConfig)
      busyRef.current = true; setBusy(true); setColour(value); setCheck({ branch: 'blue', index: 0, state: 'pending' }); setError('')
      bridge.dispatchEvent(new CustomEvent('select-car', { detail: result }))
    } catch (error) { setError(error.message) }
  }
  async function retrySave() {
    if (saving.current || saved.current) return
    saving.current = true; setSaveStatus('saving'); setError('')
    try { await completeTraffic(arrivals.current.map(item => item.colour)); saved.current = true; setSaveStatus('saved'); onStateChange({ complete: true, persisted: true }) }
    catch (error) { setSaveStatus('error'); setError(error.message) }
    finally { saving.current = false }
  }
  return <section className="traffic-workspace" aria-label="Conditional Traffic Controller" aria-busy={busy}>
    <PhaserCanvas sceneFactory={sceneFactory} config={config} label="Isometric traffic board: four lanes lead to one common black endpoint." />
    <div className="traffic-collection" aria-hidden="true" />
    <div role="group" aria-label="Choose a car to explore a branch">{COLOURS.map((value, i) => <button key={value} className="traffic-car" style={{ left: positions[i][0] + 179, top: positions[i][1] }} disabled={!ready || busy} aria-label={`Select ${value} car`} aria-pressed={colour === value} onClick={() => select(value)}><img src={ASSETS.worlds.world2.level6.phase1.cars[value].right} alt="" /></button>)}</div>
    <div className="traffic-tv" aria-label="Traffic pseudocode" aria-live="polite"><TrafficSnippet colour={colour} check={check} /></div>
    <span className="traffic-else-label">OTHER COLOURS</span><span className="traffic-end-label">END</span>
    {error && <div className="traffic-feedback" role="alert"><p>{error}</p>{saveStatus === 'error' && <button onClick={retrySave}>RETRY SAVE</button>}</div>}

  </section>
}
