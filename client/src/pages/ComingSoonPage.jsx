import { useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import Art from '../components/ui/Art.jsx'
import { ASSETS } from '../lib/assets.js'
import { HOMEPAGE_ASSETS } from '../lib/homepageAssets.js'
import { useDashboard } from '../features/learning/useDashboard.js'
import { WORLD_PRESENTATION } from '../features/learning/worldLevelPresentation.js'
import '../styles/comingSoon.css'

// Shown after the last released activity, until Dunia 3 has real activities.
export default function ComingSoonPage({ user }) {
  const { data, error, retry } = useDashboard(user.id)
  const [expanded, setExpanded] = useState(false)
  const world = WORLD_PRESENTATION.W3
  return <LearnerLayout user={user} data={data} className="coming-soon-layout">
    <button className="coming-soon-back" aria-label="Back to Level 8 Phase 2" title="Back to Level 8 Phase 2" onClick={() => navigate('/activities/L8P2')}><img src={ASSETS.shared.icons.navigation.arrowSideLight} alt="" /></button>
    <section className="coming-soon-panel" aria-labelledby="coming-soon-title">
      <h1 id="coming-soon-title"><Art src={ASSETS.shared.icons.worlds[world.icon]} width={world.width} height={world.height} naturalWidth={world.naturalWidth} /><span>{world.title}</span></h1>
      <p className="coming-soon-badge">Coming Soon!!</p>
      <div className="coming-soon-scene">
        <p className="coming-soon-speech">OOP Dunia 3 will come soon stay tuned</p>
        <div className="coming-soon-avatar">
          <img className="coming-soon-tile" src={HOMEPAGE_ASSETS.welcomeTile} alt="" />
          <img className="coming-soon-person" src={HOMEPAGE_ASSETS.welcomeAvatar} alt="Dunia" />
        </div>
      </div>
    </section>
    {data && <WorldTray data={data} expanded={expanded} onToggle={() => setExpanded(value => !value)} onWorldSelect={item => navigate(`/worlds/${item.worldId}`)} />}
    {error && <section className="coming-soon-error" role="alert"><p>{error}</p><button className="mustard-button" onClick={retry}>TRY AGAIN</button></section>}
  </LearnerLayout>
}
