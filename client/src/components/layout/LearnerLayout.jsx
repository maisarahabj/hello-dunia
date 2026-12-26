import { useEffect, useRef, useState } from 'react'
import { ASSETS } from '../../lib/assets.js'
import { navigate } from '../../app/router.js'
import { signOut } from '../../features/auth/authService.js'
import { useDesignViewport } from './useDesignViewport.js'
import SkillsPanel from '../home/SkillsPanel.jsx'
import Art from '../ui/Art.jsx'
import AppLink from '../ui/AppLink.jsx'

const nav = ASSETS.shared.icons.navigation
export default function LearnerLayout({ user, data, className = '', children }) {
  const { viewport, style } = useDesignViewport()
  const [skills, setSkills] = useState(false)
  const [notice, setNotice] = useState(null)
  const [signingOut, setSigningOut] = useState(false)
  const dialog = useRef(null)
  useEffect(() => { if (notice && !dialog.current.open) dialog.current.showModal() }, [notice])
  async function logout() {
    setSigningOut(true)
    try { await signOut() }
    catch (error) { setNotice({ title: 'Unable to sign out', text: error.message }); setSigningOut(false) }
  }
  return <main className={`dashboard-viewport ${className}`} ref={viewport} style={style}>
    <div className="dashboard-stage">
      <aside className="dashboard-sidebar" aria-label="Main navigation">
        <Art className="sidebar-bot" src={nav.assistant} width={46} height={57} />
        <nav>
          <button className={!skills ? 'selected' : ''} aria-label="Home" onClick={() => { setSkills(false); navigate('/') }}><Art src={nav.home} width={35} height={32} naturalWidth={260} /></button>
          <button className={skills ? 'selected' : ''} aria-label="Skills" aria-expanded={skills} aria-controls="skills-menu" onClick={() => setSkills(!skills)}><Art src={nav.skills} width={35} height={32} /></button>
          <button aria-label="Achievements" onClick={() => setNotice({ title: 'Achievements', text: 'Your achievements will appear here as you complete your Java journey. This feature is coming soon.' })}><Art src={nav.achievements} width={34} height={31} naturalWidth={260} /></button>
          <button aria-label="Settings" onClick={() => setNotice({ title: 'Settings', text: 'Account settings are coming soon. You can sign out using Logout.' })}><Art src={nav.settings} width={34} height={31} naturalWidth={260} /></button>
        </nav>
        <button className="sidebar-profile" aria-label="Your profile" onClick={() => setNotice({ title: data?.profile.displayName || 'Your profile', text: user.email })}><img src={ASSETS.shared.ui.profile} alt="" /></button>
        <div className="sidebar-initials"><Art src={ASSETS.shared.branding.helloInitial} width={40} height={39} naturalWidth={639} /><Art src={ASSETS.shared.branding.duniaInitial} width={40} height={42} naturalWidth={643} /></div>
      </aside>
      <header className="dashboard-header">
        <AppLink to="/" aria-label="Hello Dunia home"><img className="hello-logo" src={ASSETS.shared.branding.hello} alt="Hello" /><img className="dunia-logo" src={ASSETS.shared.branding.dunia} alt="Dunia" /></AppLink>
        <p>LEARN / EXPLORE / BUILD</p>
        <button className="logout-button" disabled={signingOut} onClick={logout}>{signingOut ? 'Leaving…' : 'Logout'}</button>
      </header>
      {children}
      {skills && data && <SkillsPanel data={data} onClose={() => setSkills(false)} onLevelSelect={level => {
        setSkills(false)
        navigate(level.levelId === 'L4' ? '/activities/L4P101' : level.levelId === 'L6' ? '/activities/L6P101' : ['L1', 'L2', 'L3', 'L5', 'L7', 'L8'].includes(level.levelId) ? `/activities/${level.levelId}P1` : `/worlds/${level.worldId}`)
      }} />}
    </div>
    <dialog className="home-dialog" ref={dialog} onClose={() => setNotice(null)} aria-labelledby="notice-title">
      <form method="dialog"><button className="dialog-close" aria-label="Close">×</button></form>
      <h2 className="type-heading-1" id="notice-title">{notice?.title}</h2>
      <p className="type-description">{notice?.text}</p>
    </dialog>
  </main>
}
