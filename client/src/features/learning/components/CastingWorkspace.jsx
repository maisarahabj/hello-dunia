import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createCastingScene } from '../../../worlds/world-1/level-3/phase-1/Phase1Scene.js'
import { CASTING_MISSIONS, convertNumber, creditConversion } from '../../../worlds/world-1/level-3/phase-1/phase1Logic.js'

const config = { width: 1628, height: 820, pixelArt: false, render: { pixelArt: false, antialias: true }, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }

export default function CastingWorkspace({ onStateChange, onEvidence, objectives = [] }) {
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => Phaser => createCastingScene(Phaser, bridge), [bridge])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [input, setInput] = useState('')
  const [selected, setSelected] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [lastConversion, setLastConversion] = useState(null)
  const [credits, setCredits] = useState({})
  useEffect(() => shareInteraction(() => ({ input, targetType: selected, animating: busy, output: result?.display ?? null, discarded: result?.discarded ?? null, feedback: error })), [input, selected, busy, result, error])
  const creditsRef = useRef({})
  const selector = useRef(null)
  useEffect(() => {
    const ready = () => setReady(true)
    const complete = event => {
      busyRef.current = false; setBusy(false); setResult(event.detail)
      const next = event.detail.replay ? creditsRef.current : creditConversion(creditsRef.current, event.detail)
      creditsRef.current = next; setCredits(next)
      if (!event.detail.replay) onEvidence?.({ kind: 'conversion', input: event.detail.input, target: event.detail.target })
      onStateChange({ complete: CASTING_MISSIONS.every(mission => Object.hasOwn(next, mission.id)) })
    }
    bridge.addEventListener('ready', ready)
    bridge.addEventListener('conversion-complete', complete)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('conversion-complete', complete) }
  }, [bridge, onStateChange, onEvidence])
  const done = id => objectives.length ? objectives.some(item => item.id === id && item.complete) : Object.hasOwn(credits, id)
  function play(conversion, replay = false) {
    if (!ready || busyRef.current) return
    busyRef.current = true; setBusy(true); setInput(conversion.input); setSelected(conversion.target); setOpen(false); setError(''); setResult(null)
    setLastConversion(conversion)
    bridge.dispatchEvent(new CustomEvent('convert', { detail: { ...conversion, replay } }))
  }
  function convert(type) {
    if (!ready || busyRef.current) return
    try {
      const conversion = convertNumber(input, type)
      play(conversion)
      selector.current?.focus()
    } catch (error) { setError(error.message); setOpen(false); selector.current?.focus() }
  }
  return <section className="casting-workspace" aria-label="Number conversion machine" aria-busy={busy}>
    <PhaserCanvas sceneFactory={sceneFactory} config={config} label="Numerical type conversion machine. Converted values leave on the green platform; discarded fractions follow the red pathway." />
    <div className="casting-controls">
      <label className="sr-only" htmlFor="casting-input">Number between 0 and 10, with at most two decimal places</label>
      <input id="casting-input" inputMode="decimal" autoComplete="off" maxLength={16} placeholder="Number between 0-10. . ." value={input} disabled={busy} aria-invalid={Boolean(error)} aria-describedby="casting-feedback" onChange={event => { setInput(event.target.value); setError(''); setResult(null); bridge.dispatchEvent(new Event('clear')) }} />
      <div className="casting-selector" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }} onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); selector.current?.focus() } }}>
        <button ref={selector} className="casting-select" disabled={!ready || busy} aria-expanded={open} aria-controls="casting-types" onClick={() => setOpen(value => !value)}>{selected ? selected.toUpperCase() : 'DATA TYPE'}</button>
        {open && <div className="casting-options" role="group" aria-label="Target data type" id="casting-types">{['float', 'double', 'int'].map(type => <button key={type} className={`casting-type casting-type-${type}`} disabled={!ready || busy} onClick={() => convert(type)}>{type.toUpperCase()}</button>)}</div>}
      </div>
      <button className="casting-replay" disabled={!ready || busy || !lastConversion} onClick={() => play(lastConversion, true)}>REPLAY</button>
    </div>
    <div className="casting-feedback" id="casting-feedback" role="status" aria-live="polite">
      {error ? <p className="casting-error">{error}</p> : busy ? <p>Converting…</p> : result ? <><p>{result.input} → <strong>{result.display}</strong> ({result.target}){result.discarded && ` · removed ${result.discarded}`}</p><code>{result.java}</code></> : <p>Enter a number, then choose a data type.</p>}
    </div>
    <ol className="casting-missions" aria-label="Conversion missions">{CASTING_MISSIONS.map(mission => <li key={mission.id} className={done(mission.id) ? 'is-complete' : ''}><span aria-hidden="true"><img src={done(mission.id) ? '/assets/worlds/world-shared/greendot.svg' : '/assets/shared/icons/misc/incomplete.svg'} alt=""/></span> {mission.label}<span className="sr-only">{done(mission.id) ? ', complete' : ', remaining'}</span></li>)}</ol>
  </section>
}
