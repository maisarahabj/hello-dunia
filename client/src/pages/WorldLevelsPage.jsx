import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import { useDashboard } from '../features/learning/useDashboard.js'
import { worldProgress } from '../features/progress/dashboardProgress.js'

export default function WorldLevelsPage({ user, worldId }) {
  const { data, error, retry } = useDashboard(user.id)
  const world = data?.worlds.find(item => item.worldId === worldId)
  const summary = data && world ? worldProgress(worldId, data.levels, data.activities, data.progress) : null
  return <LearnerLayout user={user} data={data} className="world-levels-layout">
    {world && summary && <section className="world-levels-panel">
      <header><div><h1 className="type-heading-1">{world.title}</h1><p className="type-description">Choose a level, then a phase to practise.</p></div><button className="mustard-button" onClick={() => navigate('/')}>HOME</button></header>
      <div className="level-cards">{summary.levels.map(level => <article className="level-card" key={level.levelId}>
        <h2 className="type-heading-2">{level.title}</h2><p className="type-description">{level.description}</p><span className="level-completion">{level.completed ? 'COMPLETED' : level.available ? 'IN PROGRESS' : 'LOCKED'}</span>
        <div className="level-phase-actions">{data.activities.filter(activity => activity.level_id === level.levelId).map(activity => {
          const record = data.progress.find(item => item.activityId === activity.activity_id)
          const implemented = activity.activity_id === 'L1P1'
          const preview = activity.activity_id === 'L1P2'
          const canOpen = world.isActive && level.isActive && activity.is_active === true && (implemented || preview) && ['completed', 'unlocked'].includes(record?.status)
          return <button key={activity.activity_id} disabled={!canOpen} onClick={() => navigate(`/activities/${activity.activity_id}`)}>PHASE {activity.phase}{!implemented && !preview ? ' · COMING SOON' : preview ? ' · PREVIEW' : ''}</button>
        })}</div>
      </article>)}</div>
    </section>}
    {(!data || error || (data && !world)) && <section className="dashboard-status" role={error ? 'alert' : 'status'}><h1 className="type-heading-1">{error || (data ? 'World not found' : 'Loading levels…')}</h1>{error && <button className="mustard-button" onClick={retry}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
