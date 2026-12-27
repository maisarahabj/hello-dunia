import ItemArrayCanvas from '../features/learning/components/ItemArrayCanvas.jsx'
import AmmoCanvas from '../features/learning/components/AmmoCanvas.jsx'
import MovementCanvas from '../features/learning/components/MovementCanvas.jsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import { useSavedActivity } from '../features/learning/useSavedActivity.js'
import { useDashboard } from '../features/learning/useDashboard.js'
import ActivityPanel from '../features/learning/components/ActivityPanel.jsx'
import PhaseHeading from '../features/learning/components/PhaseHeading.jsx'
import Phase2Workspace from '../features/learning/components/Phase2Workspace.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import { useHintHistory } from '../features/assist/useHintHistory.js'
import { loadLesson } from '../services/lessonService.js'
import { lessonText } from '../worlds/world-1/level-1/phase-1/phase1Logic.js'
import VariablesCanvas from '../features/learning/components/VariablesCanvas.jsx'
import HealthCanvas from '../features/learning/components/HealthCanvas.jsx'
import BooleanCanvas from '../features/learning/components/BooleanCanvas.jsx'
import StatsCanvas from '../features/learning/components/StatsCanvas.jsx'

const NEXT = { L1P2: '/activities/L2P1', L2P2: '/activities/L3P1', L3P2: '/activities/L4P101', L4P2: '/activities/L5P1', L5P2: '/activities/L6P101', L6P202: '/activities/L7P1', L7P2: '/activities/L8P1' }

export default function Phase2PreviewPage({ user, activityId = 'L1P2', levelId = 'L1' }) {
  const itemArray=activityId==='L8P2'
  const ammo=activityId==='L7P2'
  const [playbackOutput,setPlaybackOutput]=useState('')
  const variables = activityId === 'L2P2'
  const health = activityId === 'L3P2'
  const [gameState, setGameState] = useState(null)
  const [execution, setExecution] = useState(null)
  const [running, setRunning] = useState(false)
  const [complete, setComplete] = useState(false)
  const stats = activityId === 'L4P2'
  const booleans = activityId === 'L5P2'
  const switchMovement=activityId==='L6P202'
  const movement = activityId === 'L6P2'||switchMovement
  const [interactionFeedback,setInteractionFeedback]=useState('')
  const stopRef = useRef(null)
  const stop = useCallback(() => { stopRef.current?.stop(); if(!itemArray)setGameState(null); setInteractionFeedback('') }, [itemArray])
  // L1P2 is not an active saved activity; it keeps its in-page completion.
  const saved = activityId !== 'L1P2'
  const { session, setSession, error: sessionError, retry: retrySession, save: saveMovement, saving } = useSavedActivity(activityId, saved)
  const missions = (session?.evidence ?? []).filter(event => event.kind === (itemArray?'item_array_mission':ammo?'ammo_mission':'java_mission')).map(event => event.missionId)
  const onValidation = useCallback(result => { if (result?.passed) setComplete(true) }, [])
  const onExecution = useCallback(result => { setExecution(result); setInteractionFeedback(''); if (result?.learningProgress) setSession(previous => !previous || result.learningProgress.version >= previous.version ? result.learningProgress : previous) }, [setSession])
  const { data, error, retry } = useDashboard(user.id)
  const [lesson, setLesson] = useState(null)
  const [lessonError, setLessonError] = useState('')
  const [revision, setRevision] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [panelExtended, setPanelExtended] = useState(false)
  // Every run brings the canvas back so its result is never hidden.
  const onRunning = useCallback(value => { setRunning(value); if (value) setPanelExtended(false) }, [])
  const [hintIndex, setHintIndex] = useState(null)
  const hintButton = useRef(null)
  const hintPopover = useRef(null)
  const hintOpen = hintIndex !== null
  useHintHistory(user.id, activityId, lesson?.hints[hintIndex])
  useEffect(() => { if (hintOpen) hintPopover.current?.focus() }, [hintOpen])
  useEffect(() => {
    let alive = true
    loadLesson(activityId, levelId).then(result => { if (alive) { setLesson(result); setLessonError('') } })
      .catch(error => { if (alive) setLessonError(error.message) })
    return () => { alive = false }
  }, [revision, activityId, levelId])
  const completed = saved ? session?.completed === true : complete
  const loadError = error || lessonError || (!session && sessionError)
  const itemDestination=itemArray?data?.activities.find(row=>row.prerequisite_activity_id===activityId&&row.is_active===true):null
  const destination = movement||ammo ? data?.activities.find(row => row.activity_id === (ammo?'L8P1':switchMovement?'L7P1':'L6P202') && row.is_active === true) : null
  const next = itemArray ? `/activities/${itemDestination?.activity_id ?? 'L9P1'}` : movement||ammo ? destination && (ammo?'/activities/L8P1':switchMovement?'/activities/L7P1':'/activities/L6P202') : NEXT[activityId]
  const level = data?.levels.find(item => item.levelId === levelId)
  function closeHints() { setHintIndex(null); hintButton.current?.focus() }
  return <LearnerLayout user={user} data={data} className={`activity-layout phase2-layout ${!variables ? 'platformer-phase2-layout' : ''} ${variables || health || stats || booleans || movement || ammo || itemArray ? 'variables-phase2-layout' : ''} ${health || stats || booleans || movement || ammo || itemArray ? 'health-phase2-layout' : ''} ${expanded ? 'activity-worlds-open' : ''}`}>
    <PhaseHeading phase={2} level={level} />
    {data && lesson && level && (!saved || session) && <>
      <Phase2Workspace draftKey={itemArray?`hello-dunia:code:${user.id}:${activityId}`:undefined} progressNotice={ammo||itemArray ? sessionError : null} playbackOutput={playbackOutput} interactionFeedback={interactionFeedback} stopRef={stopRef} activity={lesson.activity} completedMissions={missions} completed={completed} onExecution={onExecution} onGameState={setGameState} onValidation={onValidation} onRunning={onRunning} />
      <ActivityPanel extended={panelExtended} onToggleExtended={saved ? () => setPanelExtended(value => !value) : undefined} userId={user.id} objectives={session?.objectives} evidence={session?.evidence} execution={execution} completedSteps={ammo||itemArray?missions:[]} key={activityId} level={level} activity={lesson.activity} completed={completed} />
      {itemArray&&<ItemArrayCanvas gameState={gameState} gameConfig={lesson.activity.gameConfig} onStop={stop}/>}
      {ammo&&<AmmoCanvas gameState={gameState} gameConfig={lesson.activity.gameConfig} onStop={stop} onPlayback={setPlaybackOutput} onFinished={saveMovement}/>}
      {variables && <VariablesCanvas gameState={gameState} />}
      {health && <HealthCanvas gameState={gameState} running={running} />}
      {movement && <MovementCanvas gameState={gameState} gameConfig={lesson.activity.gameConfig} onStop={stop} onObserved={saveMovement} onFeedback={setInteractionFeedback} />}
      {booleans && <BooleanCanvas gameState={gameState} onStop={stop} />}
      {stats && <StatsCanvas gameConfig={lesson.activity.gameConfig} gameState={gameState} />}
      {movement && sessionError && <div className="movement-save-error" role="alert">{sessionError}<button onClick={retrySession}>RETRY</button></div>}
      <WorldTray compact data={data} expanded={expanded} onToggle={() => setExpanded(!expanded)} onWorldSelect={world => navigate(`/worlds/${world.worldId}`)} />
      <div className="activity-footer">
        <button className="hint-button" ref={hintButton} disabled={!lesson.hints.length} aria-expanded={hintOpen} aria-controls="lesson-hint" onClick={() => setHintIndex(hintOpen ? null : 0)}>NEED HINT?</button>
        <button className="phase-back" onClick={() => navigate(switchMovement ? '/activities/L6P2' : movement ? '/activities/L6P102' : stats ? '/activities/L4P103' : `/activities/${levelId}P1`)}>{lesson.activity.gameConfig.navigation?.back_button_label || 'BACK TO PHASE 1'}</button>
        <button className="phase-next" disabled={(!booleans && running) || !completed || !next || ((movement||ammo) && saving)} title={!next ? 'The next activity is not available yet.' : undefined} onClick={() => navigate(next)}>{lesson.activity.gameConfig.navigation?.next_button_label || 'NEXT'}</button>
      </div>
      {hintOpen && <section className="hint-popover" id="lesson-hint" ref={hintPopover} tabIndex={-1} aria-label="Lesson hints" onKeyDown={event => { if (event.key === 'Escape') closeHints() }}>
        <header><h2 className="type-heading-2">Hint {hintIndex + 1} of {lesson.hints.length}</h2><button aria-label="Close hints" onClick={closeHints}>×</button></header>
        <p aria-live="polite">{lessonText(lesson.hints[hintIndex].text)}</p>
        <nav aria-label="Hint pages"><button aria-label="Previous hint" disabled={hintIndex === 0} onClick={() => setHintIndex(index => index - 1)}>‹</button><span>{hintIndex + 1} / {lesson.hints.length}</span><button aria-label="Next hint" disabled={hintIndex === lesson.hints.length - 1} onClick={() => setHintIndex(index => index + 1)}>›</button></nav>
      </section>}
    </>}
    {(loadError || !data || !lesson || (saved && !session)) && <section className="dashboard-status" role={loadError ? 'alert' : 'status'}><h1 className="type-heading-1">{loadError ? 'Unable to load this lesson' : 'Loading your lesson…'}</h1><p>{loadError}</p>{loadError && <button className="mustard-button" onClick={() => { retry(); retrySession(); setRevision(value => value + 1) }}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
