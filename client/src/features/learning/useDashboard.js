import { useEffect, useState } from 'react'
import { loadDashboard } from '../../services/dashboardService.js'

export function useDashboard(userId) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let alive = true
    loadDashboard(userId).then(value => { if (alive) { setData(value); setError('') } })
      .catch(error => { if (alive) setError(error.message) })
    return () => { alive = false }
  }, [userId, revision])
  return { data, error, retry: () => setRevision(value => value + 1) }
}
