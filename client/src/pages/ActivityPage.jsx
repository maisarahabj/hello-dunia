import { useEffect, useMemo, useRef, useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import PhaserCanvas from '../game/PhaserCanvas.jsx'
import { useDashboard } from '../features/learning/useDashboard.js'
import ActivityPanel from '../features/learning/components/ActivityPanel.jsx'
import MatchingWorkspace from '../features/learning/components/MatchingWorkspace.jsx'
import CastingWorkspace from '../features/learning/components/CastingWorkspace.jsx'
import { loadLesson } from '../services/lessonService.js'
import { createPhase1Scene } from '../worlds/world-1/level-1/phase-1/Phase1Scene.js'
import { acceptedMessage, MAX_MESSAGE_LENGTH, MIN_PRINTED_MESSAGES, lessonText } from '../worlds/world-1/level-1/phase-1/phase1Logic.js'

const gameConfig = { width: 774, height: 741, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }
export default function ActivityPage({ user, activityId = 'L1P1', levelId = 'L1' }) {
  const matching = activityId === 'L2P1'
  const casting = activityId === 'L3P1'
  const { data, error, retry } = useDashboard(user.id)
  const [lesson, setLesson] = useState(null)
  const [lessonError, setLessonError] = useState('')
  const [revision, setRevision] = useState(0)
  const [ready, setReady] = useState(false)
  const [value, setValue] = useState('')
  const [inputError, setInputError] = useState('')
  const [history, setHistory] = useState([])
  const [matchingState, setMatchingState] = useState({ complete: false })
  const [expanded, setExpanded] = useState(false)
  const [hintIndex, setHintIndex] = useState(null)
  const hintButton = useRef(null)
  const hintPopover = useRef(null)
  const nextId = useRef(0)
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => Phaser => createPhase1Scene(Phaser, bridge), [bridge])
  const hintOpen = hintIndex !== null
  useEffect(() => { if (hintOpen) hintPopover.current?.focus() }, [hintOpen])
  useEffect(() => {
    let alive = true
    loadLesson(activityId, levelId).then(result => { if (alive) { setLesson(result); setLessonError('') } })
      .catch(error => { if (alive) setLessonError(error.message) })
    return () => { alive = false }
  }, [revision, activityId, levelId])
  useEffect(() => {
    const onReady = () => setReady(true)
    bridge.addEventListener('ready', onReady)
    return () => bridge.removeEventListener('ready', onReady)
  }, [bridge])
  const complete = matching || casting ? matchingState.complete : history.length >= MIN_PRINTED_MESSAGES
  const level = data?.levels.find(item => item.levelId === levelId)
  function print(event) {
    event.preventDefault()
    const text = acceptedMessage(value)
    if (!text) { setInputError(`Enter a message of 1–${MAX_MESSAGE_LENGTH} characters. Spaces alone do not count.`); return }
    if (!ready || !lesson || !data) return
    const message = { id: ++nextId.current, text }
    setHistory(items => [...items, message])
    bridge.dispatchEvent(new CustomEvent('print', { detail: message }))
    setValue('')
    setInputError('')
  }
  function closeHints() { setHintIndex(null); hintButton.current?.focus() }
  return <LearnerLayout user={user} data={data} className={`activity-layout ${matching ? 'variables-layout' : casting ? 'casting-layout' : ''} ${expanded ? 'activity-worlds-open' : ''}`}>
    <span className="phase-badge">PHASE 1</span>
    {data && lesson && level && <>
      {casting ? <CastingWorkspace onStateChange={setMatchingState} /> : matching ? <MatchingWorkspace gameConfig={lesson.activity.gameConfig} onStateChange={setMatchingState} /> : <div className="greenhouse"><PhaserCanvas sceneFactory={sceneFactory} config={gameConfig} label="Input and output activity greenhouse" /></div>}
      <ActivityPanel level={level} activity={lesson.activity} />
      {!matching && !casting && <><form className="print-form" onSubmit={print}>
        <label className="sr-only" htmlFor="print-message">Message to print, maximum {MAX_MESSAGE_LENGTH} characters</label>
        <input id="print-message" autoComplete="off" placeholder={lesson.activity.gameConfig.ui?.input_placeholder || 'Type a message...'} maxLength={MAX_MESSAGE_LENGTH} value={value} onChange={event => { setValue(event.target.value); setInputError('') }} aria-invalid={Boolean(inputError)} aria-describedby={inputError ? 'print-error' : undefined} />
        <button disabled={!ready}>{lesson.activity.gameConfig.ui?.print_button_label || 'PRINT'}</button>
        {inputError && <p className="print-error" id="print-error" role="alert">{inputError}</p>}
      </form>
      <div className="sr-only" role="log" aria-live="polite" aria-label="Printed output history">{history.map(message => <p key={message.id}>{message.text}</p>)}</div>
      <p className="sr-only" role="status">{complete ? 'Practice complete. Phase 2 is ready.' : `${history.length} of ${MIN_PRINTED_MESSAGES} messages printed.`}</p></>}
      <WorldTray compact data={data} expanded={expanded} onToggle={() => setExpanded(!expanded)} onWorldSelect={world => navigate(`/worlds/${world.worldId}`)} />
      <div className="activity-footer">
        <button className="hint-button" ref={hintButton} disabled={!lesson.hints.length} aria-expanded={hintIndex !== null} aria-controls="lesson-hint" onClick={() => setHintIndex(hintIndex === null ? 0 : null)}>NEED HINT?</button>
        <button className="phase-next" disabled={!complete} onClick={() => navigate(`/activities/${levelId}P2`)}>{lesson.activity.gameConfig.ui?.next_button_label || 'PHASE 2'}</button>
      </div>
      {hintIndex !== null && <section className="hint-popover" id="lesson-hint" ref={hintPopover} tabIndex={-1} aria-label="Lesson hints" onKeyDown={event => { if (event.key === 'Escape') closeHints() }}>
        <header><h2 className="type-heading-2">Hint {hintIndex + 1} of {lesson.hints.length}</h2><button aria-label="Close hints" onClick={closeHints}>×</button></header>
        <p aria-live="polite">{lessonText(lesson.hints[hintIndex].text)}</p>
        <nav aria-label="Hint pages"><button aria-label="Previous hint" disabled={hintIndex === 0} onClick={() => setHintIndex(index => Math.max(0, index - 1))}>‹</button><span>{hintIndex + 1} / {lesson.hints.length}</span><button aria-label="Next hint" disabled={hintIndex === lesson.hints.length - 1} onClick={() => setHintIndex(index => Math.min(lesson.hints.length - 1, index + 1))}>›</button></nav>
      </section>}
    </>}
    {(error || lessonError || !data || !lesson) && <section className="dashboard-status" role={error || lessonError ? 'alert' : 'status'}><h1 className="type-heading-1">{error || lessonError ? 'Unable to load this lesson' : 'Loading your lesson…'}</h1><p>{error || lessonError}</p>{(error || lessonError) && <button className="mustard-button" onClick={() => { retry(); setRevision(value => value + 1) }}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
