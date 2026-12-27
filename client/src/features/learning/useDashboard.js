import { useEffect, useState } from 'react'
import { loadDashboard } from '../../services/dashboardService.js'

export function useDashboard(userId, { includeResume = false } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!userId) return
    let alive = true
    loadDashboard(userId, { includeResume }).then(value => { if (alive) { setData(value); setError('') } })
      .catch(error => { if (alive) setError(error.message) })
    return () => { alive = false }
  }, [userId, revision, includeResume])
  return { data: userId ? data : null, error: userId ? error : '', retry: () => setRevision(value => value + 1) }
}
