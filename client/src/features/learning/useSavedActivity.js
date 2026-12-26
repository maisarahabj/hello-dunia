import { useCallback, useEffect, useRef, useState } from 'react'
import { getActivitySession, recordActivityEvidence } from '../../services/activitySessionService.js'

// Server-owned progress for one activity. Events are saved in order; a failed
// event is kept so that Retry can send it again. L7 ammo playback belongs
// to one verified run: a new Run replaces it, so obsolete shot events are not replayed.
export function useSavedActivity(activityId, enabled = true) {
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(0)
  const [revision, setRevision] = useState(0)
  const queue = useRef(Promise.resolve())
  const failed = useRef([])
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    if (!enabled) return
    let active = true
    getActivitySession(activityId).then(value => { if (active) { setSession(value); setError('') } })
      .catch(error => { if (active) setError(error.message) })
    return () => { active = false }
  }, [activityId, enabled, revision])
  const save = useCallback(event => {
    setPending(count => count + 1)
    queue.current = queue.current.then(() => recordActivityEvidence(activityId, event))
      .then(value => { if (alive.current) { setSession(previous => !previous || value.version >= previous.version ? value : previous); if (!failed.current.length) setError('') } })
      .catch(error => { if (activityId !== 'L7P2') failed.current.push(event); if (alive.current) setError(error.message) })
      .finally(() => { if (alive.current) setPending(count => count - 1) })
  }, [activityId])
  const retry = useCallback(() => {
    const events = failed.current.splice(0)
    setError('')
    if (events.length) events.forEach(save)
    else setRevision(value => value + 1)
  }, [save])
  return { session, setSession, save, retry, error, saving: pending > 0 }
}
