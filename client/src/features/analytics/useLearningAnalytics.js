import { useEffect, useState } from 'react'
import { loadLearningAnalytics } from './analyticsService.js'

export function useLearningAnalytics(userId, { range = 'all', world = '', concept = '', enabled = true } = {}) {
  const [state, setState] = useState({ data: null, error: '', loading: false }), [revision, setRevision] = useState(0)
  useEffect(() => {
    const refresh = () => setRevision(value => value + 1)
    window.addEventListener('hello-dunia:learning-changed', refresh)
    window.addEventListener('focus', refresh)
    return () => { window.removeEventListener('hello-dunia:learning-changed', refresh); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    if (!userId || !enabled) return
    let alive = true
    // Keep the previous view visible while a filter refreshes.
    loadLearningAnalytics(userId, { range, world, concept }).then(data => { if (alive) setState({ data, error: '', loading: false }) })
      .catch(error => { if (alive) setState(previous => ({ ...previous, error: error.message, loading: false })) })
    return () => { alive = false }
  }, [userId, enabled, range, world, concept, revision])
  return { data: userId && enabled ? state.data : null, error: state.error, retry: () => setRevision(value => value + 1) }
}
