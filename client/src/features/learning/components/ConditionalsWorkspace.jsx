import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { ASSETS } from '../../../lib/assets.js'
import { createCarDecisionScene } from '../../../worlds/world-2/level-6/phase-1/CarDecisionScene.js'
import { carAnimationResult } from '../../../worlds/world-2/level-6/phase-1/carDecisionBoard.js'
import { switchResult } from '../../../../../shared/logicActivities.mjs'
import '../../../styles/loops.css'
import '../../../styles/conditionals.css'

const render = { pixelArt: false, antialias: true, roundPixels: false }
const ifCanvas = { width: 1702, height: 1514, transparent: true, backgroundColor: undefined, pixelArt: false, render, scale: { mode: 0, autoCenter: 0 } }

function Snippet({ config, isSwitch, check }) {
  const index = check?.index ?? 0
  const branch = config.routing.evaluation_order[index]
  const unmatched = check?.state === 'false'
  if (isSwitch) return <code>
    <span><b>switch</b> (<i>car</i>)</span>
    <span className="decision-current-line">{branch ? <><b>case</b> <em className={`branch-colour-${branch.value}`}>{branch.value}</em>:</> : <b>default:</b>}</span>
    <span className={unmatched ? 'branch-skipped' : ''}>{'  '}car.<strong>enter</strong>;</span>
    {branch && <span className={unmatched ? 'branch-skipped' : ''}>{'  '}<b>break</b>;</span>}
  </code>
  return <code>
    <span className="decision-current-line">{branch.keyword === 'else' ? <b>else</b> : <><b>{branch.keyword}</b> (<i>car</i> == <em className={`branch-colour-${branch.colour}`}>{branch.colour}</em>)</>}</span>
    <span className={unmatched ? 'branch-skipped' : ''}>{'  '}car.<strong>enter</strong>;</span>
  </code>
}

export default function ConditionalsWorkspace({ activity, onEvidence }) {
  const config = activity.gameConfig
  const isSwitch = activity.activityId === 'L6P102'
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => Phaser => createCarDecisionScene(Phaser, bridge), [bridge])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState(null)
  const [check, setCheck] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => shareInteraction(() => ({ circuit: isSwitch ? 'switch' : 'if_else', selectedCar: selected, animating: busy, paused, currentCheck: check ? { index: check.index, result: check.state } : null, feedback: error })), [isSwitch, selected, busy, paused, check, error])
  const locked = useRef(false)
  const callback = useRef(onEvidence)
  useEffect(() => { callback.current = onEvidence }, [onEvidence])
  useEffect(() => {
    const ready = () => setReady(true)
    const condition = ({ detail }) => setCheck(detail)
    const playback = ({ detail }) => {
      const active = detail === 'playing' || detail === 'paused'
      locked.current = active; setBusy(active); setPaused(detail === 'paused')
      if (detail === 'stopped') { setSelected(null); setCheck(null); setError('') }
    }
    const fail = () => { setError('An activity image could not load. Refresh to retry.'); setReady(false); setBusy(false); locked.current = false }
    const arrived = ({ detail }) => {
      locked.current = false; setBusy(false)
      callback.current?.(isSwitch ? { kind: 'switch', value: detail.colour } : { kind: 'conditional', colour: detail.colour })
    }
    bridge.addEventListener('playback-state', playback); bridge.addEventListener('ready', ready); bridge.addEventListener('condition', condition); bridge.addEventListener('arrived', arrived); bridge.addEventListener('asset-error', fail)
    return () => { bridge.removeEventListener('playback-state', playback); bridge.removeEventListener('ready', ready); bridge.removeEventListener('condition', condition); bridge.removeEventListener('arrived', arrived); bridge.removeEventListener('asset-error', fail) }
  }, [bridge, isSwitch])
  function select(value) {
    if (!ready || locked.current) return
    try {
      if (isSwitch) switchResult(value, config)
      const result = carAnimationResult(value)
      locked.current = true; setBusy(true); setSelected(value); setCheck(null); setError('')
      bridge.dispatchEvent(new CustomEvent('select-car', { detail: result }))
    } catch (error) { locked.current = false; setBusy(false); setError(error.message) }
  }
  function play() {
    if (paused) bridge.dispatchEvent(new CustomEvent('playback', { detail: 'resume' }))
    else if (selected !== null) select(selected)
  }
  const choices = isSwitch ? config.input.available_values : config.input.available_car_colours
  return <section className={`conditional-workspace ${isSwitch ? 'conditional-switch' : 'conditional-if'}`} aria-label={isSwitch ? 'Switch car circuit' : 'If else traffic circuit'} aria-busy={busy}>
    <PhaserCanvas sceneFactory={sceneFactory} config={ifCanvas} label="Car circuit with blue, green, yellow and default lanes" />
    <div className="conditional-choices" role="group" aria-label="Choose a car colour">{choices.map(value => <button key={value} disabled={!ready || busy} aria-label={`Select ${value} car`} aria-pressed={selected === value} onClick={() => select(value)}><img src={ASSETS.worlds.world2.level6.phase1.cars[value].right} alt="" /></button>)}</div>
    <img className="conditional-arrow" src={ASSETS.worlds.world2.level6.phase1.arrow} alt="" />
    <div className="conditional-tv loop7-output" aria-label="Current pseudocode" aria-live="polite"><Snippet config={config} isSwitch={isSwitch} check={check} /></div>
    <div className="conditional-playback" role="group" aria-label="Animation playback">
      <button aria-label="Stop animation and return to start" disabled={!ready || selected === null} onClick={() => bridge.dispatchEvent(new CustomEvent('playback', { detail: 'stop' }))}><img src="/assets/worlds/world-2/level-6/shared/button_stop.png" alt="" /></button>
      <button aria-label={paused ? 'Resume animation' : 'Play animation'} disabled={!ready || selected === null || (busy && !paused)} onClick={play}><img src="/assets/worlds/world-2/level-6/shared/button_play.png" alt="" /></button>
      <button aria-label="Pause animation" disabled={!ready || !busy || paused} onClick={() => bridge.dispatchEvent(new CustomEvent('playback', { detail: 'pause' }))}><img src="/assets/worlds/world-2/level-6/shared/button_pause.png" alt="" /></button>
    </div>
    {error && <p className="conditional-error" role="alert">{error}</p>}
  </section>
}
