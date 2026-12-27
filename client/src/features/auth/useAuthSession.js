import { navigate } from '../../app/router.js'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient.js'

export function useAuthSession() {
  const [state, setState] = useState({ user: null, loading: true, error: '' })
  useEffect(() => {
    if (!supabase) return
    let alive = true
    let eventReceived = false
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      eventReceived = true
      if (alive) {
        setState({ user: session?.user ?? null, loading: false, error: '' })
        if (event === 'PASSWORD_RECOVERY') navigate('/reset-password', { replace: true })
      }
    })
    supabase.auth.getSession().then(({ data, error }) => {
      if (alive && !eventReceived) setState({ user: data.session?.user ?? null, loading: false, error: error?.message ?? '' })
    }).catch(error => {
      if (alive) setState({ user: null, loading: false, error: error.message })
    })
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [])
  return supabase ? state : { user: null, loading: false, error: 'Supabase is not configured.' }
}
