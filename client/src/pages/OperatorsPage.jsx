import { useEffect, useRef, useState } from 'react'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import PhaseHeading from '../features/learning/components/PhaseHeading.jsx'
import ActivityPanel from '../features/learning/components/ActivityPanel.jsx'
import OperatorsWorkspace from '../features/learning/components/OperatorsWorkspace.jsx'
import { useDashboard } from '../features/learning/useDashboard.js'
import { useHintHistory } from '../features/assist/useHintHistory.js'
import { loadLesson } from '../services/lessonService.js'
import { getActivitySession, recordActivityEvidence } from '../services/activitySessionService.js'
import { canOpenActivity } from '../features/progress/dashboardProgress.js'
import { navigate } from '../app/router.js'
import { lessonText } from '../worlds/world-1/level-1/phase-1/phase1Logic.js'
import '../styles/operators.css'

export default function OperatorsPage({ user, activityId, levelId = 'L4', Workspace = OperatorsWorkspace }) {
  const { data, error: dashboardError } = useDashboard(user.id)
  const [lesson, setLesson] = useState(null)
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')
  const [hint, setHint] = useState(null)
  const hintButton = useRef(null)
  const hintPopover = useRef(null)
  const hintOpen = hint !== null
  useHintHistory(user.id, activityId, lesson?.hints[hint])
  useEffect(() => { if (hintOpen) hintPopover.current?.focus() }, [hintOpen])
  function closeHints() { setHint(null); hintButton.current?.focus() }
  const [revision, setRevision] = useState(0)
  const [failedCount, setFailedCount] = useState(0)
  const [saving, setSaving] = useState(0)
  const queue = useRef(Promise.resolve())
  const failed = useRef([])
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    let active = true
    Promise.all([loadLesson(activityId, levelId), getActivitySession(activityId)]).then(([content, progress]) => {
      if (active) { setLesson(content); setSession(progress); setError('') }
    }).catch(error => { if (active) setError(error.message) })
    return () => { active = false }
  }, [activityId, levelId, revision])
  function save(event) {
    setSaving(n => n + 1)
    const work = queue.current.then(() => recordActivityEvidence(activityId, event)).then(progress => {
      if (alive.current) { setSession(progress); setError('') }
    }).catch(error => { failed.current.push(event); if (alive.current) { setFailedCount(failed.current.length); setError(error.message) } }).finally(() => { if (alive.current) setSaving(n => n - 1) })
    queue.current = work
    return work
  }
  const level = data?.levels.find(level => level.levelId === levelId)
  const progress = data ? data.progress.filter(p => p.activityId !== activityId).concat({ activityId, status: session?.completed ? 'completed' : session?.status ?? 'unlocked' }) : []
  const next = { L4P101: 'L4P102', L4P102: 'L4P103', L4P103: 'L4P2', L5P1: 'L5P2', L6P101: 'L6P102', L6P102: 'L6P2', L7P1: data?.activities.some(row=>row.activity_id==='L7P2'&&row.is_active===true)?'L7P2':'L8P1', L8P1: 'L8P2' }[activityId]
  const tabs = lesson?.activity.gameConfig.ui?.operator_tabs ?? lesson?.activity.gameConfig.ui?.activity_tabs ?? []
  return <LearnerLayout user={user} data={data} className="activity-layout casting-layout operators-layout">
    <PhaseHeading phase={1} level={level} />
    {data && lesson && session && <>
      {levelId !== 'L6' && tabs.length > 0 && <nav className="operator-tabs" aria-label="Lesson activities">{tabs.map(tab => {
        const row = data.activities.find(row => row.activity_id === tab.activity_id)
        const available = tab.activity_id === activityId || (row && canOpenActivity(row, progress))
        return <button key={tab.activity_id} aria-current={tab.activity_id === activityId ? 'page' : undefined} disabled={!available || saving > 0 || failedCount > 0} onClick={() => navigate(`/activities/${tab.activity_id}`)}>{tab.label.toUpperCase()}</button>
      })}</nav>}
      {activityId === 'L6P102' && <button className="conditional-back" disabled={saving > 0 || failedCount > 0} onClick={() => navigate('/activities/L6P101')} aria-label="Back to If Else"><span aria-hidden="true">‹</span><strong>IF ELSE</strong></button>}
      <Workspace activity={lesson.activity} initialEvidence={session.evidence} objectives={session.objectives} completed={session.completed} onEvidence={save} />
      <ActivityPanel userId={user.id} objectives={session.objectives} evidence={session.evidence} key={activityId} activity={lesson.activity} level={level} completed={session.completed} />
      <WorldTray compact data={data} expanded={false} onToggle={() => navigate(`/worlds/${level?.worldId ?? 'W1'}`)} onWorldSelect={world => navigate(`/worlds/${world.worldId}`)} />
      <div className="activity-footer"><button className="hint-button" ref={hintButton} disabled={!lesson.hints.length} aria-expanded={hintOpen} aria-controls="lesson-hint" onClick={() => setHint(hintOpen ? null : 0)}>NEED HINT?</button><button className="phase-next" disabled={!session.completed || saving > 0 || failedCount > 0 || !next} title={!next ? 'The next activity is not available yet.' : undefined} onClick={() => navigate(`/activities/${next}`)}>{activityId === 'L6P101' ? 'SWITCH' : 'NEXT'}</button></div>
      {hintOpen && <section className="hint-popover" id="lesson-hint" ref={hintPopover} tabIndex={-1} aria-label="Lesson hints" onKeyDown={event => { if (event.key === 'Escape') closeHints() }}>
        <header><h2 className="type-heading-2">Hint {hint + 1} of {lesson.hints.length}</h2><button aria-label="Close hints" onClick={closeHints}>×</button></header>
        <p aria-live="polite">{lessonText(lesson.hints[hint].text)}</p>
        <nav aria-label="Hint pages"><button aria-label="Previous hint" disabled={hint === 0} onClick={() => setHint(index => index - 1)}>‹</button><span>{hint + 1} / {lesson.hints.length}</span><button aria-label="Next hint" disabled={hint === lesson.hints.length - 1} onClick={() => setHint(index => index + 1)}>›</button></nav>
      </section>}
    </>}
    {(error || dashboardError) && <section className={lesson && session ? 'operator-save-error' : 'dashboard-status'} role="alert"><p>{error || dashboardError}</p><button onClick={() => { const pending = failed.current.splice(0); setFailedCount(0); if (pending.length) pending.forEach(save); else setRevision(n => n + 1) }}>RETRY</button></section>}
    {!error && !dashboardError && (!lesson || !session || !data) && <section className="dashboard-status" role="status">Loading activity…</section>}
  </LearnerLayout>
}
