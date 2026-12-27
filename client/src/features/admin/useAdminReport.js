import { useEffect, useState } from 'react'
import { getAdminReport } from './adminService.js'

export function useAdminReport(path, onForbidden) {
  const [state, setState] = useState({ path: null, data: null, error: '' }), [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    getAdminReport(path, controller.signal).then(data => { if (!controller.signal.aborted) setState({ path, data, error: '' }) })
      .catch(error => {
        if (controller.signal.aborted) return
        setState({ path, data: null, error: error.message })
        if (error.status === 403) onForbidden?.()
      })
    return () => controller.abort()
  }, [path, onForbidden, revision])
  return { data: state.path === path ? state.data : null, curriculum: state.data?.curriculum ?? null, loading: Boolean(path) && state.path !== path, error: state.path === path ? state.error : '', retry: () => setRevision(value => value + 1) }
}
