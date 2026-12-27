import { useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import Art from '../components/ui/Art.jsx'
import { ASSETS } from '../lib/assets.js'
import { useDashboard } from '../features/learning/useDashboard.js'
import { worldProgress } from '../features/progress/dashboardProgress.js'
import { levelResumeActivity, LEVEL_PRESENTATION, WORLD_PRESENTATION } from '../features/learning/worldLevelPresentation.js'
import '../styles/worldLevels.css'

const previewAsset = filename => `${import.meta.env.BASE_URL}assets/worlds/world-shared/choosing-levels/${filename}`

export default function WorldLevelsPage({ user, worldId }) {
  const { data, error, retry } = useDashboard(user.id, { includeResume: true })
  const [expanded, setExpanded] = useState(false)
  const world = data?.worlds.find(item => item.worldId === worldId)
  const summary = data && world ? worldProgress(worldId, data.levels, data.activities, data.progress) : null
  const appearance = WORLD_PRESENTATION[worldId]
  return <LearnerLayout user={user} data={data} className="world-levels-layout" showBack>
    {world && summary && <section className="world-levels-panel" aria-labelledby="world-levels-title">
      <header>
        <h1 className="type-heading-1" id="world-levels-title">{appearance && <Art src={ASSETS.shared.icons.worlds[appearance.icon]} width={appearance.width} height={appearance.height} naturalWidth={appearance.naturalWidth} />}<span>{appearance?.title ?? world.title}</span></h1>
        <p>Choose a level to resume your learning</p>
      </header>
      <div className="level-cards">{summary.levels.map(level => {
        const presentation = LEVEL_PRESENTATION[level.levelId]
        const comingSoon = worldId === 'W3' || !presentation?.previews.length
        const destination = !comingSoon && levelResumeActivity(data, level)
        const status = level.completed ? 'completed' : destination ? 'continue' : 'locked'
        return <article className={`level-card ${comingSoon ? 'level-coming-soon' : ''}`} key={level.levelId} aria-labelledby={`title-${level.levelId}`}>
          <div className="level-number">LEVEL {level.levelId.slice(1)}</div>
          <div className="level-card-body">
            <h2 id={`title-${level.levelId}`}>{presentation && <Art src={ASSETS.shared.icons.skills[presentation.icon]} width={42} height={43} naturalWidth={presentation.naturalWidth} />}<span>{level.title}</span></h2>
            <p className="level-description">{level.description}</p>
            {comingSoon ? <div className="level-soon-container"><span>COMING<br />SOON</span></div> : <>
              <div className={`level-previews ${presentation.previews.length === 1 ? 'single-preview' : ''}`} aria-label={`${level.title} activity previews`}>
                {presentation.previews.map((filename, index) => <div className={`level-preview level-preview-phase-${index + 1}`} key={filename}>
                  <img src={previewAsset(filename)} alt={`${level.title}, Phase ${index + 1} preview`} draggable="false" />
                </div>)}
              </div>
              <button className={`level-resume ${status}`} disabled={!destination} aria-label={destination ? `Resume ${level.title}` : `${level.title} locked`} onClick={() => destination && navigate(`/activities/${destination}`)}>{status.toUpperCase()}</button>
            </>}
          </div>
        </article>
      })}</div>
    </section>}
    {data && <WorldTray data={data} expanded={expanded} onToggle={() => setExpanded(value => !value)} onWorldSelect={world => { setExpanded(false); navigate(`/worlds/${world.worldId}`) }} />}
    {(!data || error || (data && !world)) && <section className="dashboard-status" role={error ? 'alert' : 'status'}><h1 className="type-heading-1">{error || (data ? 'World not found' : 'Loading levels…')}</h1>{error && <button className="mustard-button" onClick={retry}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
