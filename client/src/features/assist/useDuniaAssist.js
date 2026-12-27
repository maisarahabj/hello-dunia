import { useCallback, useEffect, useRef, useState } from 'react'
import { askDunia, getAssistConversation } from '../../services/activitySessionService.js'
import { activitySnapshot } from './activitySnapshot.js'

/** One learner's conversation for one activity. Loads when the tab first opens. */
export function useDuniaAssist(activityId, opened) {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('idle')
  const [mode, setMode] = useState(null)
  const [failure, setFailure] = useState(null)
  const [revision, setRevision] = useState(0)
  const request = useRef(null)
  const loaded = useRef(false)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (!opened || loaded.current) return
    const controller = new AbortController()
    getAssistConversation(activityId, controller.signal).then(result => {
      if (controller.signal.aborted) return
      loaded.current = true
      setMessages(result.messages); setFailure(null)
      setMode(result.practice ? 'practice' : result.available ? 'ready' : 'offline')
    }).catch(error => { if (!controller.signal.aborted) setFailure({ text: error.message }) })
    return () => controller.abort()
  }, [activityId, opened, revision])

  const send = useCallback(async (text, requestId = crypto.randomUUID()) => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setStatus('thinking'); setFailure(null)
    try {
      const reply = await askDunia({ activityId, message: text, requestId, ...activitySnapshot() }, controller.signal)
      if (!controller.signal.aborted) {
        setMessages(items => [...items, { ...reply.message, codeChanged: reply.codeChanged }])
        if (typeof reply.available === 'boolean') setMode(reply.practice ? 'practice' : reply.available ? 'ready' : 'offline')
      }
    } catch (error) {
      if (!controller.signal.aborted) setFailure({ text: error.message, retry: { text, requestId } })
    } finally { request.current = null; if (!controller.signal.aborted) setStatus('idle') }
  }, [activityId])

  function submit() {
    const text = draft.trim()
    if (!text || request.current || !mode) return
    setMessages(items => [...items, { role: 'learner', text }]); setDraft('')
    send(text)
  }
  // Reusing the request ID prevents a retried message from being stored twice.
  const retry = () => failure?.retry ? send(failure.retry.text, failure.retry.requestId) : setRevision(value => value + 1)
  return { messages, draft, setDraft, submit, retry, failure, mode, thinking: status === 'thinking' }
}
