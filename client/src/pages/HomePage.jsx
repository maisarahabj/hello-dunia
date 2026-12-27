import { useState } from 'react'
import { navigate } from '../app/router.js'
import { ASSETS } from '../lib/assets.js'
import { HOMEPAGE_ASSETS } from '../lib/homepageAssets.js'
import { useDashboard } from '../features/learning/useDashboard.js'
import { completionProgress, PUBLIC_CURRICULUM, resumeActivity } from '../features/learning/homepageProgress.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import HomePreviewGame from '../components/home/HomePreviewGame.jsx'
import HomeAuthCard from '../components/home/HomeAuthCard.jsx'
import InstructionPanel from '../components/home/InstructionPanel.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import Art from '../components/ui/Art.jsx'
import '../styles/homePreview.css'

export default function HomePage({ user = null, connectionError = '', authMode = 'welcome' }) {
  const { data, error, retry } = useDashboard(user?.id, { includeResume: true })
  const [tab, setTab] = useState('instructions')
  const [expanded, setExpanded] = useState(false)
  const firstName = data?.profile.displayName?.trim().split(/\s+/)[0] || 'learner'
  const progress = completionProgress(data ?? {})
  const resume = data ? resumeActivity(data) : null
  const showForm = authMode === 'reset-password' || (!user && authMode !== 'welcome')
  const signIn = () => navigate('/login')
  return <LearnerLayout user={user} data={user ? data : PUBLIC_CURRICULUM} className={`home-preview-layout ${!user ? 'home-guest' : ''}`} onSignIn={signIn} onRegister={() => navigate('/register')} showBack>
    <div className="home-welcome-avatar" aria-label="Dunia welcomes you">
      <img className="home-welcome-tile" src={HOMEPAGE_ASSETS.welcomeTile} alt="" />
      <img className="home-welcome-person" src={HOMEPAGE_ASSETS.welcomeAvatar} alt="Dunia" />
    </div>
    <div className="welcome-speeches" aria-label="Welcome messages">
      <p>{user ? `Hello! Welcome ${firstName}!! :)` : 'Hello! Welcome :)'}</p>
      <p>Choose a world below to begin/continue learning.</p>
      <p>Your Java adventure starts here with Hello Dunia</p>
    </div>
    <section className="home-game-frame" aria-label="Game preview">
      <header><h2>GAME PREVIEW</h2><p>Try what you will learn to build</p></header>
      <div className="home-game-outline" />
      <HomePreviewGame />
    </section>
    {showForm ? <HomeAuthCard mode={authMode} connectionError={connectionError} user={user} /> : <section className={`welcome-panel ${user ? 'learner-welcome' : 'guest-welcome'}`} aria-label={user ? 'Your learning progress' : 'Welcome to Hello Dunia'}>
      <Art className="welcome-bot" src={ASSETS.shared.icons.homepage.assistant} width={103} height={127} naturalWidth={103} />
      <div className="welcome-copy">
        <h1 className="type-heading-1">{user ? `Welcome, ${firstName}!` : 'Welcome!'}</h1>
        {!user && <h2>YOUR JAVA JOURNEY STARTS HERE</h2>}
        <p className="type-description">{user ? 'Great to see you again! Keep learning, keep building and become a coding hero.' : 'No coding experience needed. Learn at your own pace.'}</p>
      </div>
      {user && <div className="overall-progress">
        <div><strong>Completion progress</strong><span>{data ? `${progress.completed}/${progress.total} activities` : 'Loading…'}</span></div>
        <progress value={progress.completed} max={progress.total || 1} aria-label="Activities completed" />
      </div>}
      {error ? <div className="home-progress-error" role="alert"><p>{error}</p><button onClick={retry}>TRY AGAIN</button></div> : <button className="home-continue" disabled={Boolean(user) && (!data || !resume)} onClick={user ? () => navigate(`/activities/${resume}`) : signIn}>{user ? 'CONTINUE LEARNING' : 'SIGN IN TO START LEARNING'}</button>}
    </section>}
    <InstructionPanel tab={tab} onTabChange={setTab} preview homepage />
    {(!user || data) && <WorldTray data={user ? data ?? PUBLIC_CURRICULUM : PUBLIC_CURRICULUM} guest={!user || !data} expanded={expanded} onToggle={() => setExpanded(value => !value)} onWorldSelect={user ? world => navigate(`/worlds/${world.worldId}`) : signIn} />}
  </LearnerLayout>
}
