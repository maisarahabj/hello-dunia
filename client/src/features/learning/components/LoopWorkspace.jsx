import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createLoopScene } from '../../../worlds/world-2/level-7/phase-1/LoopScene.js'
import { LOOP_DEFAULTS, loopPlan } from '../../../../../shared/logicActivities.mjs'
import '../../../styles/loops.css'

const canvas = { width: 1508, height: 1150, transparent: true, backgroundColor: undefined, pixelArt: false, render: { pixelArt: false, antialias: true, roundPixels: false }, scale: { mode: 0, autoCenter: 0 } }
const label = type => ({ for: 'FOR LOOP', while: 'WHILE LOOP', do_while: 'DO WHILE LOOP' })[type]
const number = value => /^\d+$/.test(value) ? Number(value) : NaN
function LoopCode({ type, start, operator, target, update, stage, goals, checked }) {
  const initial = `goals = ${start}`
  const checking = ['condition', 'finished'].includes(stage) && typeof checked === 'boolean'
  const condition = `${checking ? goals : 'goals'} ${operator} ${target}`
  const conditionLine = type === 'do_while' ? 4 : 1
  const change = `    goals = goals ${update === '++' ? '+' : '-'} 1`
  const lines = type === 'do_while' ? [initial, 'do', '    shoot()', change, `while ${condition}`] : [initial, `${type === 'for' ? 'for each' : 'while'} ${condition}`, '    shoot()', change]
  const active = stage === 'condition' || stage === 'finished' ? (type === 'do_while' ? 4 : 1) : stage === 'body' ? 2 : stage === 'update' ? 3 : 0
  return <code>{lines.map((line, i) => <span key={i} className={`loop7-code-line${i === active ? ' loop7-current-line' : ''}`} aria-current={i === active ? 'step' : undefined}>{line.split(/(for each|while|do|goals|shoot|\d+|[<>=!+-]+)/g).map((token, j) => <span key={j} className={/^(for each|while|do)$/.test(token) ? 'loop7-keyword' : token === 'goals' ? 'loop7-variable' : token === 'shoot' ? 'loop7-action' : /^\d+$/.test(token) ? 'loop7-number' : /^[<>=!+-]+$/.test(token) ? 'loop7-operator' : undefined}>{token}</span>)}{checking && i === conditionLine && <b className="loop7-condition-result" data-value={String(checked)}>{checked ? 'TRUE' : 'FALSE'}</b>}</span>)}</code>
}
export default function LoopWorkspace({ activity, onEvidence }) {
  const config = activity.gameConfig
  const [bridge] = useState(() => new EventTarget())
  const factory = useMemo(() => Phaser => createLoopScene(Phaser, bridge), [bridge])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [paused, setPaused] = useState(false)
  const [type, setType] = useState('for')
  const [start, setStart] = useState(String(LOOP_DEFAULTS.start))
  const [target, setTarget] = useState(String(LOOP_DEFAULTS.target))
  const [operator, setOperator] = useState(LOOP_DEFAULTS.operator)
  const [update, setUpdate] = useState(LOOP_DEFAULTS.update)
  const [error, setError] = useState('')
  const [frame, setFrame] = useState({ goals: 0, attempts: 0, stage: 'ready' })
  useEffect(() => shareInteraction(() => ({ loopType: type, start, target, operator, update, animating: busy, paused, goals: frame.goals, attempts: frame.attempts, condition: frame.condition, stage: frame.stage, feedback: error })), [type, start, target, operator, update, busy, paused, frame, error])
  const locked = useRef(false), callback = useRef(onEvidence)
  useEffect(() => { callback.current = onEvidence }, [onEvidence])
  useEffect(() => {
    const ready = () => setReady(true)
    const frame = ({ detail }) => setFrame(detail)
    const playback = ({ detail }) => { locked.current = ['playing', 'paused'].includes(detail); setBusy(locked.current); setPaused(detail === 'paused'); if (detail === 'stopped') setError('') }
    const fail = () => { setReady(false); setError('An activity image could not load. Refresh to retry.') }
    const arrived = ({ detail }) => {
      if (!detail.iterations) setError(`${detail.start} ${detail.operator} ${detail.target} is false, so the loop took no shots. Try another operator or target.`)
      callback.current?.({ kind: 'loop', loopType: detail.loopType, start: detail.start, target: detail.target, operator: detail.operator, update: detail.update })
    }
    bridge.addEventListener('ready', ready); bridge.addEventListener('frame', frame); bridge.addEventListener('playback-state', playback); bridge.addEventListener('arrived', arrived); bridge.addEventListener('asset-error', fail)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('frame', frame); bridge.removeEventListener('playback-state', playback); bridge.removeEventListener('arrived', arrived); bridge.removeEventListener('asset-error', fail) }
  }, [bridge])
  useEffect(() => { if (ready && !locked.current) bridge.dispatchEvent(new CustomEvent('loop-preview', { detail: { start: number(start), operator, target: number(target) } })) }, [bridge, ready, start, operator, target, type, update])
  function play() {
    if (!ready) return
    if (paused) { bridge.dispatchEvent(new CustomEvent('playback', { detail: 'resume' })); return }
    if (locked.current) return
    try {
      const plan = loopPlan({ kind: 'loop', loopType: type, start: number(start), target: number(target), operator, update }, config)
      setError(''); locked.current = true; setBusy(true)
      bridge.dispatchEvent(new CustomEvent('loop-play', { detail: plan }))
    } catch (error) { setError(error.message) }
  }
  function reset() {
    bridge.dispatchEvent(new CustomEvent('playback', { detail: 'stop' }))
    setStart(String(LOOP_DEFAULTS.start)); setTarget(String(LOOP_DEFAULTS.target)); setOperator(LOOP_DEFAULTS.operator); setUpdate(LOOP_DEFAULTS.update); setError('')
    bridge.dispatchEvent(new CustomEvent('loop-preview', { detail: LOOP_DEFAULTS }))
  }
  return <section className="loop7-workspace" aria-label="Football loops" aria-busy={busy}>
    <PhaserCanvas sceneFactory={factory} config={canvas} label="Football field with goals, attempts and a comparison condition board" />
    <span className="loop7-label loop7-goals-label">goals</span><span className="loop7-label loop7-attempts-label">attempts</span><span className="loop7-label loop7-condition-label">condition</span>
    <div className="loop7-output" aria-label="Current loop pseudocode"><LoopCode type={type} start={start} target={target} operator={operator} update={update} stage={frame.stage} goals={frame.goals} checked={frame.condition} /></div>
    <output className="sr-only" aria-live="polite">Goals {frame.goals}, attempts {frame.attempts}. {frame.stage}</output>
    {error && <p className="loop7-error" role="alert">{error}</p>}
    <div className="loop7-controls">
      <div className="loop7-toolbar"><div className="loop7-tabs" role="tablist" aria-label="Loop type">{config.input.loop_types.map(value => <button type="button" key={value} role="tab" aria-selected={type === value} disabled={busy} onClick={() => { setType(value); setError('') }}>{label(value)}</button>)}</div>
        <div className="loop7-playback" role="group" aria-label="Loop playback">
          <button type="button" aria-label={paused ? 'Resume loop' : 'Play loop'} disabled={!ready || (busy && !paused)} onClick={play}><img src="/assets/worlds/world-2/level-7/phase-1/button_play.png" alt="" /></button>
          <button type="button" aria-label="Pause loop" disabled={!busy || paused} onClick={() => bridge.dispatchEvent(new CustomEvent('playback', { detail: 'pause' }))}><img src="/assets/worlds/world-2/level-7/phase-1/button_pause.png" alt="" /></button>
          <button type="button" aria-label="Stop loop" disabled={!ready} onClick={() => bridge.dispatchEvent(new CustomEvent('playback', { detail: 'stop' }))}><img src="/assets/worlds/world-2/level-7/phase-1/button_stop.png" alt="" /></button>
          <button type="button" aria-label="Reset loop" disabled={!ready} onClick={reset}><img src="/assets/worlds/world-2/level-7/phase-1/button_repeat.png" alt="" /></button>
        </div>
      </div>
      <fieldset disabled={busy} onChange={() => setError('')} onKeyDown={event => { if (event.key === 'Enter' && event.target.tagName === 'INPUT') { event.preventDefault(); play() } }}><legend className="sr-only">Configure the loop</legend>
        <div className="loop7-left-fields"><label>1. where should the goal start?<span><b>start goal</b><input aria-label="Start goal" inputMode="numeric" value={start} onChange={event => setStart(event.target.value)} /></span></label><label>3. how many points to add/deduct<span><b className="loop7-update-label">repeat goals</b><select aria-label="Loop update" value={update} onChange={event => setUpdate(event.target.value)}>{config.input.updates.map(value => <option key={value} value={value}>{value === '++' ? '++1 add 1' : '--1 deduct 1'}</option>)}</select></span></label></div>
        <div className="loop7-right-fields"><label>2. when should the loop continue?<span><b>operator</b><select aria-label="Loop comparison" value={operator} onChange={event => setOperator(event.target.value)}>{config.input.comparison_operators.map(value => <option key={value}>{value}</option>)}</select></span></label><label className="loop7-target"><span><b>target</b><input aria-label="Target goal" inputMode="numeric" value={target} onChange={event => setTarget(event.target.value)} /></span></label></div>
      </fieldset>
    </div>
  </section>
}
