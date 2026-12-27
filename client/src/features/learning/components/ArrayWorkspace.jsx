import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createArrayScene } from '../../../worlds/world-2/level-8/phase-1/ArrayScene.js'
import { ANIMAL_SPOTS } from '../../../worlds/world-2/level-8/phase-1/arrayBoard.js'
import { arrayAction } from '../../../../../shared/logicActivities.mjs'
import '../../../styles/loops.css'
import '../../../styles/arrays.css'

const canvas = { width: 1250, height: 1240, transparent: true, backgroundColor: undefined, pixelArt: false, render: { pixelArt: false, antialias: true, roundPixels: false }, scale: { mode: 0, autoCenter: 0 } }
const number = value => /^\d+$/.test(value.trim()) ? Number(value) : NaN
const quote = value => JSON.stringify(value)
/** Simplified notation for beginners; the Learn tab teaches the full Java syntax. */
function ArrayScreen({ values, highlight, found }) {
  const lines = found ? [`find animal[${found.index}]`, quote(found.value)] : [`animal[] = ${values.length}`, ...values.flatMap((value,index)=>value===null?[]:[`animal[${index}] = ${quote(value)}`])]
  return <code>{lines.map((line,index)=><span key={index} className={`loop7-code-line${found ? index===0?' loop7-current-line':'' : index===highlight+1?' loop7-current-line':''}`}>{line.split(/("[^"\n]*"|\bfind\b|\banimal\b|\d+|[=])/g).map((token,i)=><span key={i} className={token==='find'?'loop7-keyword':token==='animal'?'loop7-variable':token.startsWith('"')?'loop7-action':/^\d+$/.test(token)?'loop7-number':token==='='?'loop7-operator':undefined}>{token}</span>)}</span>)}</code>
}

export default function ArrayWorkspace({ activity, onEvidence, initialEvidence = [] }) {
  const config = activity.gameConfig
  const animals = config.input.animals
  const last = config.array.capacity - 1
  const [bridge] = useState(() => new EventTarget())
  const factory = useMemo(() => Phaser => createArrayScene(Phaser, bridge, animals), [bridge, animals])
  const [values, setValues] = useState(config.array.initial_values)
  const current = useRef(values)
  // Slots always open empty. If the saved run still holds animals, clear it before the first new action.
  const staleRun = useRef(initialEvidence.filter(event => event.kind === 'array').at(-1)?.values.some(Boolean) ?? false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false), callback = useRef(onEvidence)
  const [findIndex, setFindIndex] = useState('')
  const [replaceIndex, setReplaceIndex] = useState('')
  const [replacing, setReplacing] = useState(null)
  const [found, setFound] = useState(null)
  const [highlight, setHighlight] = useState(null)
  const [message, setMessage] = useState(null)
  useEffect(() => shareInteraction(() => ({ values, animating: busy, replacementIndex: replacing, foundIndex: found?.index ?? null, highlightedIndex: highlight, feedback: message?.text ?? '' })), [values, busy, replacing, found, highlight, message])
  useEffect(() => { callback.current = onEvidence }, [onEvidence])
  useEffect(() => {
    const ready = () => setReady(true)
    const fail = () => { setReady(false); setMessage({ error: true, text: 'An activity image could not load. Refresh to retry.' }) }
    const arrived = ({ detail }) => {
      current.current = detail.values; setValues(detail.values)
      locked.current = false; setBusy(false)
      if (detail.action === 'find') setFound(detail); else setHighlight(detail.index)
      if (staleRun.current) { staleRun.current = false; callback.current?.(arrayAction(detail.values, 'clear', undefined, undefined, config)) }
      callback.current?.(detail)
    }
    bridge.addEventListener('ready', ready); bridge.addEventListener('asset-error', fail); bridge.addEventListener('arrived', arrived)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('asset-error', fail); bridge.removeEventListener('arrived', arrived) }
  }, [bridge, config])
  function attempt(work) {
    if (!ready || locked.current) return
    setMessage(null)
    try { work() } catch (error) { setMessage({ error: true, text: error.message }) }
  }
  function play(event) {
    locked.current = true; setBusy(true); setFound(null); setHighlight(null); setReplacing(null)
    bridge.dispatchEvent(new CustomEvent('play', { detail: event }))
  }
  function requireFull() {
    const empty = current.current.filter(value => value === null).length
    if (empty) throw new Error(`Fill all ${current.current.length} slots first. ${empty} to go!`)
  }
  const choose = animal => attempt(() => {
    if (replacing !== null && current.current[replacing] === animal) throw new Error(`Index ${replacing} already holds ${animal}. Choose a different animal.`)
    play(arrayAction(current.current, replacing === null ? 'fill' : 'replace', replacing ?? undefined, animal, config))
  })
  const find = () => attempt(() => { setReplacing(null); requireFull(); play(arrayAction(current.current, 'find', number(findIndex), undefined, config)) })
  const replace = () => attempt(() => {
    if (replacing !== null) { setReplacing(null); return }
    requireFull()
    const index = number(replaceIndex)
    arrayAction(current.current, 'find', index, undefined, config)
    setReplacing(index); setMessage({ text: `Click a new animal for index ${index}.` })
  })
  const clear = () => attempt(() => {
    const event = arrayAction(current.current, 'clear', undefined, undefined, config)
    current.current = event.values; setValues(event.values)
    setReplacing(null); setFound(null); setHighlight(null); setFindIndex(''); setReplaceIndex('')
    bridge.dispatchEvent(new Event('clear'))
    callback.current?.(event)
  })
  return <section className="array8-workspace" aria-label="Animal array" aria-busy={busy}>
    <PhaserCanvas sceneFactory={factory} config={canvas} label="Array board with five indexed slots and six animals" />
    <div className="loop7-output array8-output" aria-label="Array pseudocode" aria-live="polite"><ArrayScreen values={values} highlight={highlight} found={found}/></div>
    <div className="array8-animals" role="group" aria-label={replacing === null ? 'Choose an animal for the next empty slot' : `Choose an animal for index ${replacing}`}>
      {animals.map(animal => { const spot = ANIMAL_SPOTS[animal]; return <button key={animal} type="button" aria-label={`Select ${animal}`} disabled={!ready || busy} onClick={() => choose(animal)} style={{ left: (spot.x - spot.width / 2) * .625, bottom: (992 - spot.y) * .625, width: spot.width * .625, height: spot.width * .625 * (animal === 'dinosaur' ? 1.56 : 1.25) }} /> })}
    </div>
    <ol className="sr-only" start={0} aria-label="Current array values">{values.map((value, index) => <li key={index}>Index {index}: {value ?? 'null'}</li>)}</ol>
    {message && <p className={`array8-message${message.error ? ' array8-error' : ''}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    <div className="array8-controls">
      <label>Enter index<input inputMode="numeric" aria-label={`Index to find, 0 to ${last}`} placeholder="0" value={findIndex} disabled={busy} onChange={event => { setFindIndex(event.target.value); setMessage(null) }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); find() } }} /></label>
      <button type="button" className="array8-find" disabled={!ready || busy} onClick={find}>{config.ui.find_label}</button>
      <label className="array8-second">Enter index<input inputMode="numeric" aria-label={`Index to replace, 0 to ${last}`} placeholder="0" value={replaceIndex} disabled={busy} onChange={event => { setReplaceIndex(event.target.value); setMessage(null); setReplacing(null) }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); replace() } }} /></label>
      <button type="button" className="array8-replace" disabled={!ready || busy} onClick={replace}>{replacing === null ? config.ui.replace_label : 'CANCEL'}</button>
      {values.some(value => value !== null) && <div className="array8-extra"><button type="button" className="array8-view" disabled={!ready || busy} onClick={() => { setMessage(null); setReplacing(null); setFound(null); setHighlight(null) }}>SHOW ARRAY</button><button type="button" className="array8-clear" disabled={!ready || busy} onClick={clear}>CLEAR</button></div>}
    </div>
  </section>
}
