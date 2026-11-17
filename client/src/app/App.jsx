import { usePathname } from './router.js'
import SiteLayout from '../components/layout/SiteLayout.jsx'
import HomePage from '../pages/HomePage.jsx'
import WorldsPage from '../pages/WorldsPage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import ScenePreviewPage from '../pages/ScenePreviewPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'

const routes = {
  '/': HomePage,
  '/worlds': WorldsPage,
  '/login': LoginPage,
  '/dev/scene': ScenePreviewPage,
}

export default function App() {
  const pathname = usePathname()
  const Page = routes[pathname] ?? NotFoundPage
  return <SiteLayout><Page /></SiteLayout>
}
