import { usePathname } from '../../app/router.js'
import AppLink from '../ui/AppLink.jsx'

const links = [
  { to: '/', label: 'Overview' },
  { to: '/worlds', label: 'Worlds' },
  { to: '/login', label: 'Sign in' },
  { to: '/dev/scene', label: 'Canvas test' },
]
export default function SiteLayout({ children }) {
  const path = usePathname()
  return (
    <div className="shell">
      <header className="topbar">
        <AppLink to="/" className="wordmark" aria-label="Hello Dunia home"><span className="brand-mark">HD</span><span>HELLO DUNIA</span></AppLink>
        <nav className="main-nav" aria-label="Main navigation">
          {links.map(link => <AppLink key={link.to} to={link.to} aria-current={path === link.to ? 'page' : undefined}>{link.label}</AppLink>)}
        </nav>
        <span className="environment-tag">DEVELOPMENT</span>
      </header>
      <main className="page-container">{children}</main>
      <footer className="footer">HELLO DUNIA <span>FOUNDATION BUILD · NOT FINAL UI</span></footer>
    </div>
  )
}
