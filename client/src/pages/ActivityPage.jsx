import { useEffect, useMemo, useRef, useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import PhaserCanvas from '../game/PhaserCanvas.jsx'
import { useSavedActivity } from '../features/learning/useSavedActivity.js'
import { useDashboard } from '../features/learning/useDashboard.js'
import ActivityPanel from '../features/learning/components/ActivityPanel.jsx'
import MatchingWorkspace from '../features/learning/components/MatchingWorkspace.jsx'
import CastingWorkspace from '../features/learning/components/CastingWorkspace.jsx'
import OutputWorkspace from '../features/learning/components/OutputWorkspace.jsx'
import { getActivitySession } from '../services/activitySessionService.js'
import '../styles/phase1.css'
import TrafficWorkspace from '../features/learning/components/TrafficWorkspace.jsx'
import PhaseHeading from '../features/learning/components/PhaseHeading.jsx'
import { canOpenActivity } from '../features/progress/dashboardProgress.js'
import { useHintHistory } from '../features/assist/useHintHistory.js'
import { loadLesson } from '../services/lessonService.js'
import { createPhase1Scene } from '../worlds/world-1/level-1/phase-1/Phase1Scene.js'
import { acceptedMessage, MAX_MESSAGE_LENGTH, MIN_PRINTED_MESSAGES, lessonText } from '../worlds/world-1/level-1/phase-1/phase1Logic.js'

const gameConfig = { width: 774, height: 741, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }
export default function ActivityPage({ user, activityId = 'L1P1', levelId = 'L1', preview = false }) {
  const firstOutput = activityId === 'L1P1'
  const matching = activityId === 'L2P1'
  const casting = activityId === 'L3P1'
  const traffic = activityId === 'L6P1'
  const visual = matching || casting
  const { session, save, saving, error: saveError, retry: retrySave } = useSavedActivity(activityId, visual)
  const { data, error, retry } = useDashboard(user.id)
  const [lesson, setLesson] = useState(null)
  const [lessonError, setLessonError] = useState('')
  const [revision, setRevision] = useState(0)
  const [execution, setExecution] = useState(null)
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
  useHintHistory(user.id, activityId, lesson?.hints[hintIndex])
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
  useEffect(() => {
    if (!firstOutput) return
    let alive = true
    getActivitySession(activityId).then(session => { if (alive) setMatchingState({ complete: session.completed, persisted: session.completed }) }).catch(error => { if (alive) setLessonError(error.message) })
    return () => { alive = false }
  }, [firstOutput, activityId, revision])
  const complete = visual ? session?.completed === true : firstOutput || traffic ? matchingState.complete : history.length >= MIN_PRINTED_MESSAGES
  const level = data?.levels.find(item => item.levelId === levelId)
  const storedComplete = data?.progress.some(item => item.activityId === activityId && item.status === 'completed')
  const trafficAllowed = !traffic || preview || (data && canOpenActivity({ activity_id: activityId, is_active: lesson?.activity.isActive, prerequisite_activity_id: lesson?.activity.prerequisiteActivityId }, data.progress))
  const nextActivity = data?.activities.find(item => item.activity_id === `${levelId}P2`)
  const nextAllowed = !traffic ? complete && !saving && !(visual && saveError) : !preview && (matchingState.persisted || storedComplete) && nextActivity && canOpenActivity(nextActivity, data.progress.concat(matchingState.persisted ? [{ activityId, status: 'completed' }] : []))
  function handleOutputExecution(result) {
    setExecution(result)
    if (result?.learningProgress?.completed) {
      setMatchingState({ complete: true, persisted: true })
      // Refresh the sidebar from saved progress after the server confirms completion.
      retry()
    }
  }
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
  return <LearnerLayout user={user} data={data} className={`activity-layout ${matching ? 'variables-layout' : casting ? 'casting-layout' : traffic ? 'traffic-layout' : firstOutput ? 'output-layout' : ''} ${expanded ? 'activity-worlds-open' : ''}`}>
    <PhaseHeading phase={1} level={level} />
    {data && lesson && level && trafficAllowed && (!visual || session) && <>
      {firstOutput ? <OutputWorkspace activity={lesson.activity} onExecution={handleOutputExecution} /> : traffic ? <TrafficWorkspace gameConfig={lesson.activity.gameConfig} preview={preview} completed={storedComplete} onStateChange={setMatchingState} /> : casting ? <CastingWorkspace objectives={session.objectives} onEvidence={save} onStateChange={setMatchingState} /> : matching ? <MatchingWorkspace gameConfig={lesson.activity.gameConfig} onEvidence={save} onStateChange={setMatchingState} /> : <div className="greenhouse"><PhaserCanvas sceneFactory={sceneFactory} config={gameConfig} label="Input and output activity greenhouse" /></div>}
      <ActivityPanel userId={user.id} objectives={session?.objectives} evidence={session?.evidence} execution={execution} key={activityId} level={level} activity={lesson.activity} completed={complete || (firstOutput ? matchingState.persisted : storedComplete)} />
      {!firstOutput && !matching && !casting && !traffic && <><form className="print-form" onSubmit={print}>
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
        <button className="phase-next" disabled={!nextAllowed} onClick={() => navigate(firstOutput ? '/activities/L2P1' : `/activities/${levelId}P2`)}>{firstOutput ? 'NEXT' : lesson.activity.gameConfig.ui?.next_button_label || 'PHASE 2'}</button>
      </div>
      {hintIndex !== null && <section className="hint-popover" id="lesson-hint" ref={hintPopover} tabIndex={-1} aria-label="Lesson hints" onKeyDown={event => { if (event.key === 'Escape') closeHints() }}>
        <header><h2 className="type-heading-2">Hint {hintIndex + 1} of {lesson.hints.length}</h2><button aria-label="Close hints" onClick={closeHints}>×</button></header>
        <p aria-live="polite">{lessonText(lesson.hints[hintIndex].text)}</p>
        <nav aria-label="Hint pages"><button aria-label="Previous hint" disabled={hintIndex === 0} onClick={() => setHintIndex(index => Math.max(0, index - 1))}>‹</button><span>{hintIndex + 1} / {lesson.hints.length}</span><button aria-label="Next hint" disabled={hintIndex === lesson.hints.length - 1} onClick={() => setHintIndex(index => Math.min(lesson.hints.length - 1, index + 1))}>›</button></nav>
      </section>}
    </>}
    {data && lesson && !trafficAllowed && <section className="phase-preview" role="status"><h1 className="type-heading-1">Complete the previous activity first</h1><p>L6P1 requires L5P2. That activity is not released yet.</p>{import.meta.env.DEV && <button className="mustard-button" onClick={() => navigate('/dev/activities/L6P1')}>OPEN DEVELOPMENT PREVIEW</button>}</section>}
    {visual && session && saveError && <section className="operator-save-error" role="alert"><p>{saveError}</p><button onClick={retrySave}>RETRY</button></section>}
    {visual && !session && data && lesson && <section className="dashboard-status" role={saveError ? 'alert' : 'status'}><h1 className="type-heading-1">{saveError ? 'Unable to load this lesson' : 'Loading your lesson…'}</h1><p>{saveError}</p>{saveError && <button className="mustard-button" onClick={retrySave}>TRY AGAIN</button>}</section>}
    {(error || lessonError || !data || !lesson) && <section className="dashboard-status" role={error || lessonError ? 'alert' : 'status'}><h1 className="type-heading-1">{error || lessonError ? 'Unable to load this lesson' : 'Loading your lesson…'}</h1><p>{error || lessonError}</p>{(error || lessonError) && <button className="mustard-button" onClick={() => { retry(); setRevision(value => value + 1) }}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
