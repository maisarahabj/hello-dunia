import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/profileService.js'

// UI routing only. Every admin API independently verifies the live protected role.
export function useApplicationRole(userId) {
  const [state, setState] = useState({ userId: null, profile: null, error: '' }), [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision(value => value + 1), [])
  useEffect(() => {
    if (!userId) return
    let alive = true
    getMyProfile(userId).then(profile => {
      if (!profile || !['learner', 'admin'].includes(profile.role)) throw new Error('Your account profile is not ready. Please try again.')
      if (alive) setState({ userId, profile, error: '' })
    }).catch(error => { if (alive) setState({ userId, profile: null, error: error.message }) })
    return () => { alive = false }
  }, [userId, revision])
  useEffect(() => {
    if (!userId) return
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [userId, refresh])
  return { profile: userId && state.userId === userId ? state.profile : null, loading: Boolean(userId) && state.userId !== userId, error: userId && state.userId === userId ? state.error : '', refresh }
}
