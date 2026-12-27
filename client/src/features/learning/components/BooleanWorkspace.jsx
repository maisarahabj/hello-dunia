import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useRef, useState } from 'react'
import '../../../styles/booleans.css'

const art = '/assets/worlds/world-2/level-5/phase-1/'
const routes = {
  true: 'M98 407 L200 380 L303 432 L700 225 L640 194 L606 155',
  false: 'M98 407 L200 380 L105 330 L502 123 L562 154 L606 155',
}

export default function BooleanWorkspace({ onEvidence }) {
  const [value, setValue] = useState(null)
  const [busy, setBusy] = useState(false)
  const [output, setOutput] = useState(null)
  const [position, setPosition] = useState(null)
  useEffect(() => shareInteraction(() => ({ switchValue: value, signalInMotion: busy, displayedValue: output === null ? null : output ? 1 : 0 })), [value, busy, output])
  const path = useRef(null)
  const animation = useRef(null)
  const locked = useRef(false)
  const callback = useRef(onEvidence)
  useEffect(() => { callback.current = onEvidence }, [onEvidence])
  useEffect(() => () => cancelAnimationFrame(animation.current), [])

  function flick() {
    if (locked.current) return
    locked.current = true
    const next = value !== true
    setValue(next); setOutput(null); setBusy(true)
    path.current.setAttribute('d', routes[String(next)])
    const length = path.current.getTotalLength()
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : length * 3
    let started
    const tick = time => {
      started ??= time
      const progress = Math.min(1, (time - started) / duration)
      const point = path.current.getPointAtLength(length * progress)
      setPosition({ x: point.x, y: point.y })
      if (progress < 1) animation.current = requestAnimationFrame(tick)
      else {
        setOutput(next); setPosition(null); setBusy(false); locked.current = false
        callback.current?.({ kind: 'boolean', value: next })
      }
    }
    animation.current = requestAnimationFrame(tick)
  }

  return <section className="boolean-workspace" aria-label="Boolean switch circuit" aria-busy={busy}>
    <svg viewBox="0 0 800 523" role="img" aria-label={output === null ? 'Boolean circuit' : `Boolean ${output}, visual output ${output ? 1 : 0}`}>
      <image href={`${art}boolean_board_bg.png`} width="800" height="523" />
      <image href={`${art}lever_${value === true ? 'right' : 'left'}.png`} x="56" y="351" width="84" height="67" />
      <path ref={path} fill="none" stroke="none" />
      {output !== null && <image href={`${art}number_${output ? 1 : 0}.svg`} x="552" y="125" width="108" height="70" />}
      {position && <image href={`${art}glowball.png`} x={position.x - 16} y={position.y - 16} width="32" height="32" />}
    </svg>
    <button className="boolean-flick" disabled={busy} onClick={flick} aria-label={`Flick switch to ${value === true ? 'FALSE' : 'TRUE'}`}>Flick me!</button>
  </section>
}
