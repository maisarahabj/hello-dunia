import { useState } from 'react'
import { ASSETS } from '../lib/assets.js'
import { navigate } from '../app/router.js'
import { useDashboard } from '../features/learning/useDashboard.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import Greenhouse from '../components/home/Greenhouse.jsx'
import InstructionPanel from '../components/home/InstructionPanel.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import Art from '../components/ui/Art.jsx'

export default function HomePage({ user }) {
  const { data, error, retry } = useDashboard(user.id)
  const [tab, setTab] = useState('instructions')
  const [expanded, setExpanded] = useState(false)
  const firstName = data?.profile.displayName?.trim().split(/\s+/)[0] || 'learner'
  const completed = data?.progress.filter(record => record.status === 'completed').length ?? 0
  const total = data?.activities.length ?? 0
  return <LearnerLayout user={user} data={data}>
    <Greenhouse />
    <div className="welcome-speeches" aria-label="Welcome messages"><p>Hello! Welcome {firstName}!! :)</p><p>Choose a world below to begin/continue learning.</p><p>Try clicking these tiles to move me around.</p></div>
    {data && <>
      <section className="welcome-panel" aria-label="Your learning progress">
        <Art className="welcome-bot" src={ASSETS.shared.icons.homepage.assistant} width={103} height={127} />
        <h1 className="type-heading-1">Welcome, {firstName}!</h1>
        <p className="type-description">Great to see you again! Keep learning, keep building and become a coding hero.</p>
        <div className="overall-progress"><div><strong>Journey progress</strong><span><Art src={ASSETS.shared.icons.homepage.star} width={28} height={24} naturalWidth={281} /><strong>{completed}/{total} activities</strong></span></div><progress value={completed} max={total || 1} aria-label="Activities completed" /></div>
      </section>
      <InstructionPanel tab={tab} onTabChange={setTab} />
      <WorldTray data={data} expanded={expanded} onToggle={() => setExpanded(!expanded)} onWorldSelect={world => navigate(`/worlds/${world.worldId}`)} />
    </>}
    {(!data || error) && <section className="dashboard-status" role={error ? 'alert' : 'status'}><h1 className="type-heading-1">{error ? 'Unable to load your journey' : 'Welcome to Hello Dunia'}</h1><p>{error || 'Loading your profile and worlds…'}</p>{error && <button className="mustard-button" onClick={retry}>TRY AGAIN</button>}</section>}
  </LearnerLayout>
}
