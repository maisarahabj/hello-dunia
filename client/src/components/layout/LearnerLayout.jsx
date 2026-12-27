import { useFeedbackReminder } from '../../features/review/useFeedbackReminder.js'
import '../../styles/feedback.css'
import { useEffect, useRef, useState } from 'react'
import { ASSETS } from '../../lib/assets.js'
import { navigate, usePathname } from '../../app/router.js'
import { signOut } from '../../features/auth/authService.js'
import { useDesignViewport } from './useDesignViewport.js'
import SkillsPanel from '../home/SkillsPanel.jsx'
import Art from '../ui/Art.jsx'
import AppLink from '../ui/AppLink.jsx'

const nav = ASSETS.shared.icons.navigation
export default function LearnerLayout({ user, data, className = '', children, onSignIn = () => navigate('/login'), onRegister = () => navigate('/register'), administrator = false }) {
  const { viewport, style } = useDesignViewport()
  const path = usePathname()
  const feedback = useFeedbackReminder(user?.id, Boolean(user && !administrator && path !== '/feedback'))
  const isLearner = !administrator && (data?.profile?.role ? data.profile.role === 'learner' : feedback.eligible)
  const journey = path === '/my-progress' || (administrator && path.startsWith('/admin'))
  const [skills, setSkills] = useState(false)
  const [notice, setNotice] = useState(null)
  const [signingOut, setSigningOut] = useState(false)
  const dialog = useRef(null)
  const skillsButton = useRef(null)
  useEffect(() => { if (notice && !dialog.current.open) dialog.current.showModal() }, [notice])
  async function logout() {
    setSigningOut(true)
    try { await signOut(); try { sessionStorage.removeItem(`dunia:feedback-clock:${user.id}`) } catch { /* Storage may be unavailable. */ } }
    catch (error) { setNotice({ title: 'Unable to sign out', text: error.message }); setSigningOut(false) }
  }
  return <main className={`dashboard-viewport ${className}`} ref={viewport} style={style}>
    <div className="dashboard-stage">
      <aside className="dashboard-sidebar" aria-label="Main navigation">
        <Art className="sidebar-bot" src={nav.assistant} width={46} height={57} />
        <nav>
          <button className={!skills && !journey && path !== '/feedback' ? 'selected' : ''} aria-label="Home" onClick={() => { setSkills(false); navigate(administrator ? '/admin' : '/') }}><Art src={nav.home} width={35} height={32} naturalWidth={260} /></button>
          {user && !administrator && <button ref={skillsButton} className={skills ? 'selected' : ''} aria-label="Skills" title="Skills" aria-expanded={skills} aria-controls="skills-menu" onClick={() => setSkills(value => !value)}><Art src={nav.skills} width={35} height={32} /></button>}
          {user && <><button className={journey && !skills ? 'selected' : ''} aria-label={administrator ? "Admin Analytics" : "My Progress"} title={administrator ? "Admin Analytics" : "My Progress"} aria-current={journey ? 'page' : undefined} onClick={() => { setSkills(false); navigate(administrator ? '/admin' : '/my-progress') }}><Art src={nav.achievements} width={34} height={31} naturalWidth={260} /></button>
          {administrator || data?.profile?.role === 'admin' ? <button aria-label="Settings" onClick={() => setNotice({ title: 'Settings', text: 'Account settings are coming soon. You can sign out using Logout.' })}><Art src={nav.settings} width={34} height={31} naturalWidth={260} /></button> : isLearner ? <button className={`feedback-nav-button ${path === '/feedback' ? 'selected' : ''}`} aria-label="Feedback" title="Feedback" aria-current={path === '/feedback' ? 'page' : undefined} onClick={() => { setSkills(false); navigate('/feedback') }}><img src={nav.feedback} alt="" width="34" height="31" style={{ objectFit: 'contain', imageRendering: 'pixelated' }} />{feedback.visible && !skills && !notice && <span className="feedback-nudge"><img src={nav.feedbackPointer} alt="" /><span>Rate us!</span></span>}</button> : null}</>}
        </nav>
        {user && <button className="sidebar-profile" aria-label="Your profile" onClick={() => setNotice({ title: data?.profile?.displayName || 'Your profile', text: user.email })}><img src={ASSETS.shared.ui.profile} alt="" /></button>}
        <div className="sidebar-initials"><Art src={ASSETS.shared.branding.helloInitial} width={40} height={39} naturalWidth={639} /><Art src={ASSETS.shared.branding.duniaInitial} width={40} height={42} naturalWidth={643} /></div>
      </aside>
      <header className="dashboard-header">
        <AppLink to={administrator ? "/admin" : "/"} aria-label="Hello Dunia home"><img className="hello-logo" src={ASSETS.shared.branding.hello} alt="Hello" /><img className="dunia-logo" src={ASSETS.shared.branding.dunia} alt="Dunia" /></AppLink>
        <p>LEARN / EXPLORE / BUILD</p>
        {user ? <button className="logout-button" disabled={signingOut} onClick={logout}>{signingOut ? 'Leaving…' : 'Logout'}</button> : <div className="guest-auth-actions"><button className="header-register" onClick={onRegister}>REGISTER</button><button className="header-signin" onClick={onSignIn}>SIGN IN</button></div>}
      </header>
      {children}
      {skills && user && data && <SkillsPanel data={data} onClose={() => { setSkills(false); skillsButton.current?.focus() }} onLevelSelect={level => {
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
