// Minimal History API router for the scaffold. No extra package required.
// Replace with a full router when nested activity navigation is implemented.
import { useSyncExternalStore } from 'react'

function subscribe(callback) {
  window.addEventListener('popstate', callback)
  return () => window.removeEventListener('popstate', callback)
}
const getSnapshot = () => window.location.pathname
const getServerSnapshot = () => '/'
export function usePathname() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
export function navigate(path, { replace = false } = {}) {
  if (window.location.pathname === path) return
  if (replace) window.history.replaceState({}, '', path)
  else window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'instant' })
}
