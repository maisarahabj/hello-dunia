import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createMatchingScene } from '../../../worlds/world-1/level-2/phase-1/Phase1Scene.js'
import { matchingSpec, SLOT_LAYOUT, TOKEN_LAYOUT } from '../../../worlds/world-1/level-2/phase-1/phase1Logic.js'

const canvasConfig = { width: 774, height: 650, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }

export default function MatchingWorkspace({ gameConfig, onStateChange, onEvidence }) {
  const [bridge] = useState(() => new EventTarget())
  const [ready, setReady] = useState(false)
  const reported = useRef(new Set())
  const [selected, setSelected] = useState(null)
  const [state, setState] = useState({ placements: {}, complete: false, feedback: '' })
  useEffect(() => shareInteraction(() => ({ selected, placements: state.placements, completed: state.complete, feedback: state.feedback })), [selected, state])
  const { spec, error } = useMemo(() => {
    try { return { spec: matchingSpec(gameConfig), error: '' } }
    catch (error) { return { spec: null, error: error.message } }
  }, [gameConfig])
  const sceneFactory = useMemo(() => spec ? Phaser => createMatchingScene(Phaser, bridge, spec) : null, [bridge, spec])
  useEffect(() => {
    const ready = () => setReady(true)
    const update = event => {
      setState(event.detail)
      onStateChange(event.detail)
      for (const [slotId, tokenId] of Object.entries(event.detail.placements)) {
        if (reported.current.has(slotId)) continue
        reported.current.add(slotId)
        onEvidence?.({ kind: 'type_match', tokenId, slotId })
      }
      setSelected(null)
    }
    bridge.addEventListener('ready', ready)
    bridge.addEventListener('match-state', update)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('match-state', update) }
  }, [bridge, onStateChange, onEvidence])
  function choose(token) {
    setSelected(token.id)
    setState(previous => ({ ...previous, feedback: `${token.label} selected. Choose a data-type slot and press Enter.` }))
  }
  function place(slotId) {
    if (!selected) { setState(previous => ({ ...previous, feedback: 'Choose a value block first, then choose its slot.' })); return }
    bridge.dispatchEvent(new CustomEvent('place-token', { detail: { tokenId: selected, slotId } }))
  }
  return <div className="variables-workspace">
    {error ? <p role="alert" className="matching-feedback">{error}</p> : <>
      <PhaserCanvas sceneFactory={sceneFactory} config={canvasConfig} label="Match four value blocks to their Java data-type slots" />
      <p className="sr-only" id="matching-instructions">Drag each value to its data-type slot. Keyboard: Tab to a value block, press Enter to select it, then Tab to a slot and press Enter to place it. Correct blocks stay in place.</p>
      <div className="matching-keyboard" aria-label="Keyboard matching controls" aria-describedby="matching-instructions">
        {spec.tokens.map(token => {
          const layout = TOKEN_LAYOUT[token.javaType]
          const placed = Object.values(state.placements).includes(token.id)
          return <button key={token.id} className={selected === token.id ? 'is-selected' : ''} style={{ left: layout.x, top: layout.y, width: layout.width, height: layout.height }} disabled={!ready || placed} aria-pressed={selected === token.id} onClick={() => choose(token)}><span className="sr-only">Select {token.label} block{placed ? ', already matched' : ''}</span></button>
        })}
        {spec.slots.map(slot => {
          const layout = SLOT_LAYOUT[slot.id]
          return <button key={slot.id} style={{ left: layout.x - layout.width / 2, top: layout.y - layout.height / 2, width: layout.width, height: layout.height }} disabled={!ready || Boolean(state.placements[slot.id])} onClick={() => place(slot.id)}><span className="sr-only">Place selected block in {slot.label} slot</span></button>
        })}
      </div>
      <p className={`matching-feedback ${state.complete ? 'is-complete' : ''}`} role="status" aria-live="polite" aria-atomic="true">{state.feedback}</p>
    </>}
  </div>
}
