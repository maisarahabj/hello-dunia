import { usePathname } from './router.js'
import SiteLayout from '../components/layout/SiteLayout.jsx'
import HomePage from '../pages/HomePage.jsx'
import WorldsPage from '../pages/WorldsPage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import ScenePreviewPage from '../pages/ScenePreviewPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import { useEffect } from 'react'
import { navigate } from './router.js'
import { useAuthSession } from '../features/auth/useAuthSession.js'
import ActivityPage from '../pages/ActivityPage.jsx'
import WorldLevelsPage from '../pages/WorldLevelsPage.jsx'
import Phase2PreviewPage from '../pages/Phase2PreviewPage.jsx'

const routes = {
  '/worlds': WorldsPage,
  '/dev/scene': ScenePreviewPage,
}

function Redirect({ to }) {
  useEffect(() => { navigate(to, { replace: true }) }, [to])
  return <p className="app-loading" role="status">Opening your page…</p>
}

export default function App() {
  const pathname = usePathname()
  const { user, loading, error } = useAuthSession()
  if (loading) return <p className="app-loading" role="status">Loading Hello Dunia…</p>
  if (!user) return pathname === '/login' ? <LoginPage connectionError={error} /> : <Redirect to="/login" />
  if (pathname === '/login') return <Redirect to="/" />
  if (pathname === '/') return <HomePage key={user.id} user={user} />
  if (pathname === '/activities/L6P1' || (import.meta.env.DEV && pathname === '/dev/activities/L6P1')) return <ActivityPage key={`${user.id}:${pathname}`} user={user} activityId="L6P1" levelId="L6" preview={pathname.startsWith('/dev/')} />
  if (pathname === '/activities/L1P1') return <ActivityPage key={`${user.id}:L1P1`} user={user} />
  if (pathname === '/activities/L1P2') return <Phase2PreviewPage key={`${user.id}:L1P2`} user={user} />
  if (pathname === '/activities/L2P1') return <ActivityPage key={`${user.id}:L2P1`} user={user} activityId="L2P1" levelId="L2" />
  if (pathname === '/activities/L2P2') return <Phase2PreviewPage key={`${user.id}:L2P2`} user={user} activityId="L2P2" levelId="L2" />
  if (pathname === '/activities/L3P1') return <ActivityPage key={`${user.id}:L3P1`} user={user} activityId="L3P1" levelId="L3" />
  if (pathname === '/activities/L3P2') return <Phase2PreviewPage key={`${user.id}:L3P2`} user={user} activityId="L3P2" levelId="L3" />
  const worldMatch = pathname.match(/^\/worlds\/(W[123])$/)
  if (worldMatch) return <WorldLevelsPage key={`${user.id}:${worldMatch[1]}`} user={user} worldId={worldMatch[1]} />
  const Page = routes[pathname] ?? NotFoundPage
  return <SiteLayout><Page /></SiteLayout>
}
