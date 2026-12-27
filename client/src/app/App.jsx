import { usePathname } from './router.js'
import SiteLayout from '../components/layout/SiteLayout.jsx'
import HomePage from '../pages/HomePage.jsx'
import WorldsPage from '../pages/WorldsPage.jsx'
import ScenePreviewPage from '../pages/ScenePreviewPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import { useEffect } from 'react'
import { navigate } from './router.js'
import { useAuthSession } from '../features/auth/useAuthSession.js'
import ActivityPage from '../pages/ActivityPage.jsx'
import ArrayWorkspace from '../features/learning/components/ArrayWorkspace.jsx'
import LoopWorkspace from '../features/learning/components/LoopWorkspace.jsx'
import ConditionalsWorkspace from '../features/learning/components/ConditionalsWorkspace.jsx'
import BooleanWorkspace from '../features/learning/components/BooleanWorkspace.jsx'
import OperatorsPage from '../pages/OperatorsPage.jsx'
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
  const homeModes = { '/': 'welcome', '/activity/test1': 'welcome', '/login': 'signin', '/register': 'register', '/forgot-password': 'forgot-password', '/reset-password': 'reset-password' }
  if (Object.hasOwn(homeModes, pathname)) {
    if (user && ['/login', '/register', '/forgot-password'].includes(pathname)) return <Redirect to="/" />
    return <HomePage key={user?.id ?? 'guest'} user={user} connectionError={error} authMode={homeModes[pathname]} />
  }
  if (!user) return <Redirect to="/login" />
  if (/^\/activities\/L4P10[123]$/.test(pathname)) return <OperatorsPage key={pathname} user={user} activityId={pathname.split('/').at(-1)} />
  if (pathname === '/activities/L5P1') return <OperatorsPage key={`${user.id}:L5P1`} user={user} activityId="L5P1" levelId="L5" Workspace={BooleanWorkspace} />
  if (/^\/activities\/L6P10[12]$/.test(pathname)) return <OperatorsPage key={`${user.id}:${pathname}`} user={user} activityId={pathname.split('/').at(-1)} levelId="L6" Workspace={ConditionalsWorkspace} />
  if (pathname === '/activities/L7P1') return <OperatorsPage key={`${user.id}:L7P1`} user={user} activityId="L7P1" levelId="L7" Workspace={LoopWorkspace} />
  if (pathname === '/activities/L8P1') return <OperatorsPage key={`${user.id}:L8P1`} user={user} activityId="L8P1" levelId="L8" Workspace={ArrayWorkspace} />
  if (pathname === '/activities/L6P1') return <Redirect to="/activities/L6P101" />
  if (pathname === '/activities/L1P1') return <ActivityPage key={`${user.id}:L1P1`} user={user} />
  if (pathname === '/activities/L1P2') return <Phase2PreviewPage key={`${user.id}:L1P2`} user={user} />
  if (pathname === '/activities/L2P1') return <ActivityPage key={`${user.id}:L2P1`} user={user} activityId="L2P1" levelId="L2" />
  if (pathname === '/activities/L2P2') return <Phase2PreviewPage key={`${user.id}:L2P2`} user={user} activityId="L2P2" levelId="L2" />
  if (pathname === '/activities/L3P1') return <ActivityPage key={`${user.id}:L3P1`} user={user} activityId="L3P1" levelId="L3" />
  if (pathname === '/activities/L3P2') return <Phase2PreviewPage key={`${user.id}:L3P2`} user={user} activityId="L3P2" levelId="L3" />
  if (pathname === '/activities/L8P2') return <Phase2PreviewPage key={`${user.id}:L8P2`} user={user} activityId="L8P2" levelId="L8" />
  if (pathname === '/activities/L7P2') return <Phase2PreviewPage key={`${user.id}:L7P2`} user={user} activityId="L7P2" levelId="L7" />
  if (pathname === '/activities/L6P202') return <Phase2PreviewPage key={`${user.id}:L6P202`} user={user} activityId="L6P202" levelId="L6" />
  if (pathname === '/activities/L6P2') return <Phase2PreviewPage key={`${user.id}:L6P2`} user={user} activityId="L6P2" levelId="L6" />
  if (pathname === '/activities/L5P2') return <Phase2PreviewPage key={`${user.id}:L5P2`} user={user} activityId="L5P2" levelId="L5" />
  if (pathname === '/activities/L4P2') return <Phase2PreviewPage key={`${user.id}:L4P2`} user={user} activityId="L4P2" levelId="L4" />
  const worldMatch = pathname.match(/^\/worlds\/(W[123])$/)
  if (worldMatch) return <WorldLevelsPage key={`${user.id}:${worldMatch[1]}`} user={user} worldId={worldMatch[1]} />
  const Page = routes[pathname] ?? NotFoundPage
  return <SiteLayout><Page /></SiteLayout>
}
