import { useCallback, useEffect, useRef, useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import { useDashboard } from '../features/learning/useDashboard.js'
import ActivityPanel from '../features/learning/components/ActivityPanel.jsx'
import PhaseHeading from '../features/learning/components/PhaseHeading.jsx'
import Phase2Workspace from '../features/learning/components/Phase2Workspace.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import { loadLesson } from '../services/lessonService.js'
import { lessonText } from '../worlds/world-1/level-1/phase-1/phase1Logic.js'
import VariablesCanvas from '../features/learning/components/VariablesCanvas.jsx'
import HealthCanvas from '../features/learning/components/HealthCanvas.jsx'
import { healthMissionsComplete, recordHealthMission } from '../../../shared/healthContract.mjs'

export default function Phase2PreviewPage({ user, activityId = 'L1P2', levelId = 'L1' }) {
  const variables = activityId === 'L2P2'
  const health = activityId === 'L3P2'
  const [gameState, setGameState] = useState(null)
  const [running, setRunning] = useState(false)
  const [missions, setMissions] = useState([])
  const [complete, setComplete] = useState(false)
  const onValidation = useCallback(result => {
    if (health) {
      setMissions(previous => recordHealthMission(previous, result))
    } else if (result?.passed) setComplete(true)
  }, [health])
  const { data, error, retry } = useDashboard(user.id)
  const [lesson, setLesson] = useState(null)
  const [lessonError, setLessonError] = useState('')
  const [revision, setRevision] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [hintIndex, setHintIndex] = useState(null)
  const hintButton = useRef(null)
  const hintPopover = useRef(null)
  const hintOpen = hintIndex !== null
  useEffect(() => { if (hintOpen) hintPopover.current?.focus() }, [hintOpen])
  useEffect(() => {
    let alive = true
    loadLesson(activityId, levelId).then(result => { if (alive) { setLesson(result); setLessonError('') } })
      .catch(error => { if (alive) setLessonError(error.message) })
    return () => { alive = false }
  }, [revision, activityId, levelId])
  const level = data?.levels.find(item => item.levelId === levelId)
  function closeHints() { setHintIndex(null); hintButton.current?.focus() }
  return <LearnerLayout user={user} data={data} className={`activity-layout phase2-layout ${variables || health ? 'variables-phase2-layout' : ''} ${health ? 'health-phase2-layout' : ''} ${expanded ? 'activity-worlds-open' : ''}`}>
    <PhaseHeading phase={2} level={level} />
    {data && lesson && level && <>
      <Phase2Workspace activity={lesson.activity} completedMissions={missions} onGameState={setGameState} onValidation={onValidation} onRunning={setRunning} />
      <ActivityPanel level={level} activity={lesson.activity} />
      {variables && <VariablesCanvas gameState={gameState} />}
      {health && <HealthCanvas gameState={gameState} running={running} />}
      <WorldTray compact data={data} expanded={expanded} onToggle={() => setExpanded(!expanded)} onWorldSelect={world => navigate(`/worlds/${world.worldId}`)} />
      <div className="activity-footer">
        <button className="hint-button" ref={hintButton} disabled={!lesson.hints.length} aria-expanded={hintOpen} aria-controls="lesson-hint" onClick={() => setHintIndex(hintOpen ? null : 0)}>NEED HINT?</button>
        <button className="phase-back" onClick={() => navigate(`/activities/${levelId}P1`)}>BACK TO PHASE 1</button>
        <button className="phase-next" disabled={running || (health ? !healthMissionsComplete(missions) : !complete)} onClick={() => navigate(activityId === 'L1P2' ? '/activities/L2P1' : activityId === 'L2P2' ? '/activities/L3P1' : '/worlds/W1')}>NEXT</button>
      </div>
      {hintOpen && <section className="hint-popover" id="lesson-hint" ref={hintPopover} tabIndex={-1} aria-label="Lesson hints" onKeyDown={event => { if (event.key === 'Escape') closeHints() }}>
        <header><h2 className="type-heading-2">Hint {hintIndex + 1} of {lesson.hints.length}</h2><button aria-label="Close hints" onClick={closeHints}>×</button></header>
        <p aria-live="polite">{lessonText(lesson.hints[hintIndex].text)}</p>
        <nav aria-label="Hint pages"><button aria-label="Previous hint" disabled={hintIndex === 0} onClick={() => setHintIndex(index => index - 1)}>‹</button><span>{hintIndex + 1} / {lesson.hints.length}</span><button aria-label="Next hint" disabled={hintIndex === lesson.hints.length - 1} onClick={() => setHintIndex(index => index + 1)}>›</button></nav>
      </section>}
    </>}
    {(error || lessonError || !data || !lesson) && <section className="dashboard-status" role={error || lessonError ? 'alert' : 'status'}><h1 className="type-heading-1">{error || lessonError ? 'Unable to load this lesson' : 'Loading your lesson…'}</h1><p>{error || lessonError}</p>{(error || lessonError) && <button className="mustard-button" onClick={() => { retry(); setRevision(value => value + 1) }}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
