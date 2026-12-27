import { useEffect, useRef, useState } from 'react'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import { useDashboard } from '../features/learning/useDashboard.js'
import { compatibleAnswers, reviewTypes, validateReview } from '../../../shared/reviewContract.mjs'
import { announceFeedbackSubmitted, getReviewForm, submitReview } from '../features/review/reviewService.js'
import { readDraft, storeDraft } from '../features/review/reminderClock.js'
import ReviewQuestion from '../features/review/ReviewQuestion.jsx'
import { navigate } from '../app/router.js'
import '../styles/feedback.css'

export default function FeedbackPage({ user }) {
  const { data } = useDashboard(user.id)
  const key = `dunia:feedback-draft:${user.id}`
  const [form, setForm] = useState(null), [answers, setAnswers] = useState({}), [section, setSection] = useState(0)
  const [loading, setLoading] = useState(true), [sending, setSending] = useState(false), [error, setError] = useState(''), [errors, setErrors] = useState({})
  const [completed, setCompleted] = useState(false), [syncPending, setSyncPending] = useState(false), [changed, setChanged] = useState(false), [reviewed, setReviewed] = useState(false)
  const submissionId = useRef(null), title = useRef(null)
  function adopt(next, saved) {
    const previous = saved || { answers, types: form ? reviewTypes(form) : {}, schemaVersion: form?.schemaVersion }
    setForm(next); setAnswers(compatibleAnswers(next, previous.answers, previous.types)); setSection(0); setErrors({})
    if (previous.needsReview || (previous.schemaVersion && previous.schemaVersion !== next.schemaVersion)) { setChanged(true); setReviewed(false) }
  }
  async function load(signal) {
    setLoading(true); setError('')
    try {
      const result = await getReviewForm(signal)
      if (signal?.aborted) return
      if (result.feedbackSubmitted || result.accepted) {
        setCompleted(true); setSyncPending(Boolean(result.syncPending)); announceFeedbackSubmitted()
      } else {
        const draft = readDraft(key)
        submissionId.current ||= draft?.submissionId || crypto.randomUUID()
        adopt(result.form, draft || { answers: {}, types: {} })
      }
    } catch (failure) { if (!signal?.aborted) setError(failure.message) }
    finally { if (!signal?.aborted) setLoading(false) }
  }
  useEffect(() => { const controller = new AbortController(); const timer = setTimeout(() => load(controller.signal), 0); return () => { clearTimeout(timer); controller.abort() } }, [user.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (form && !completed) storeDraft(key, { formId: form.formId, schemaVersion: form.schemaVersion, types: reviewTypes(form), answers, submissionId: submissionId.current, needsReview: changed && !reviewed })
  }, [key, form, answers, completed, changed, reviewed])
  const current = form?.sections[section], blocked = Boolean(form && (!form.acceptsResponses || form.issues.length))
  function move(direction) {
    const issues = direction > 0 ? validateReview(form, answers, current.id) : {}
    setErrors(issues)
    if (Object.keys(issues).length) return
    setSection(value => value + direction); title.current?.focus()
  }
  async function submit(event) {
    event.preventDefault()
    if (section < form.sections.length - 1) { move(1); return }
    const issues = validateReview(form, answers)
    setErrors(issues)
    if (Object.keys(issues).length) { setSection(form.sections.findIndex(group => group.items.some(item => issues[item.id]))); return }
    if (sending || blocked || (changed && !reviewed)) return
    setSending(true); setError('')
    try {
      const result = await submitReview({ formId: form.formId, schemaVersion: form.schemaVersion, submissionId: submissionId.current, answers: Object.entries(answers).map(([itemId, value]) => ({ itemId, value })) })
      if (!result.accepted) throw new Error('Your response has not been confirmed. Please try again.')
      setCompleted(true); setSyncPending(Boolean(result.syncPending)); announceFeedbackSubmitted()
      if (!result.syncPending) { try { sessionStorage.removeItem(key) } catch { /* No storage available. */ } }
    } catch (failure) {
      if (failure.form) adopt(failure.form)
      else if (failure.code === 'review-schema-changed') { const result = await getReviewForm().catch(() => null); if (result?.form) adopt(result.form) }
      setError(failure.message)
    } finally { setSending(false) }
  }
  return <LearnerLayout user={user} data={data} className="feedback-layout"><section className="feedback-content" aria-label="Feedback"><div className="feedback-card">
    <header className="feedback-header"><span className="feedback-eyebrow">YOUR EXPERIENCE MATTERS</span><h1>Feedback</h1><p>Help us improve Hello Dunia.</p></header>
    {loading ? <p role="status">Loading the latest questionnaire…</p> : completed ? <div className="review-success" role="status"><h2>Thank you for your feedback!</h2><p>Your response has been received.</p>{syncPending && <><p>We are still saving your completion status; your response will not be submitted again.</p><button onClick={() => load()}>SYNC STATUS</button></>}<button onClick={() => navigate('/')}>BACK TO HOME</button></div> : !form ? <div role="alert"><p>{error}</p><button onClick={() => load()}>TRY AGAIN</button></div> : <>
      <div className="review-intro"><h2>{form.title}</h2>{form.description && <p>{form.description}</p>}</div>
      {!form.acceptsResponses && <p className="review-notice" role="status">This questionnaire is currently closed.</p>}
      {!!form.issues.length && <div className="review-notice" role="alert"><h3>This questionnaire needs a configuration update.</h3><ul>{form.issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
      {changed && <div className="review-notice" role="status"><p>The questionnaire has changed. Compatible answers have been kept; please review each section.</p><label><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} /> I have reviewed the updated questions.</label></div>}
      <div className="review-progress"><span>Section {section + 1} of {form.sections.length}</span><progress value={section + 1} max={form.sections.length} aria-label="Questionnaire progress" /></div>
      <h2 ref={title} tabIndex={-1} className="review-current-section">{current.title || `Section ${section + 1}`}</h2>{current.description && <p className="review-section-description">{current.description}</p>}
      <form onSubmit={submit} noValidate><fieldset className="review-fields" disabled={sending || blocked}>{current.items.map(item => <ReviewQuestion key={item.id} item={item} value={answers[item.id]} error={errors[item.id]} onChange={value => { setAnswers(previous => ({ ...previous, [item.id]: value })); setErrors(previous => ({ ...previous, [item.id]: '' })) }} />)}</fieldset>
        {error && <p className="review-notice" role="alert">{error}</p>}
        <div className="review-actions"><button type="button" disabled={section === 0 || sending} onClick={() => move(-1)}>PREVIOUS</button>{section < form.sections.length - 1 ? <button type="button" disabled={sending || blocked} onClick={() => move(1)}>NEXT</button> : <button className="review-submit" type="submit" disabled={sending || blocked || (changed && !reviewed)}>{sending ? 'SUBMITTING…' : 'SUBMIT FEEDBACK'}</button>}</div>
      </form><p className="review-privacy">Hello Dunia does not automatically attach your account details, code or chat history to your answers.</p>
    </>}
  </div></section></LearnerLayout>
}
