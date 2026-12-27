import { useEffect, useRef, useState } from 'react'
import { navigate } from '../../app/router.js'
import { signIn, signUp, requestPasswordReset, updatePassword } from '../../features/auth/authService.js'
import { ASSETS } from '../../lib/assets.js'
import Art from '../ui/Art.jsx'

export default function HomeAuthCard({ mode, connectionError = '', user }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [errorMode, setErrorMode] = useState(mode)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const firstInput = useRef(null)
  const card = useRef(null)
  const register = mode === 'register'
  const forgot = mode === 'forgot-password'
  const reset = mode === 'reset-password'
  useEffect(() => {
    firstInput.current?.focus({ preventScroll: true })
    const frame = requestAnimationFrame(() => {
      if (window.matchMedia('(max-width: 760px)').matches) card.current?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [mode])
  async function submit(event) {
    event.preventDefault()
    setError(''); setErrorMode(mode); setNotice('')
    if (register && !name.trim()) { setError('Enter your name.'); return }
    if (reset && password !== confirmation) { setError('Your passwords do not match.'); return }
    setBusy(true)
    try {
      if (register) {
        const result = await signUp(email.trim(), password, name.trim())
        if (result.session) navigate('/')
        else { setNotice('Check your email to confirm your account, then sign in.'); navigate('/login') }
      } else if (forgot) {
        await requestPasswordReset(email.trim())
        setNotice('If an account exists for this email, a password reset link has been sent.')
      } else if (reset) {
        if (!user) throw new Error('Open the password reset link from your email first.')
        await updatePassword(password)
        navigate('/')
      } else {
        await signIn(email.trim(), password)
        navigate('/')
      }
    } catch (error) { setError(error.message) }
    finally { setBusy(false) }
  }
  function switchTo(path) { setError(''); setNotice(''); navigate(path) }
  return <section ref={card} className={`welcome-panel home-auth-card ${register ? 'register-card' : 'signin-card'}`} aria-label={register ? 'Create an account' : forgot ? 'Reset your password' : reset ? 'Choose a new password' : 'Sign in'}>
    <Art className="welcome-bot" src={ASSETS.shared.icons.homepage.assistant} width={103} height={127} naturalWidth={103} />
    <form className="home-auth-form" onSubmit={submit}>
      <div className="home-auth-fields">
        {(forgot || reset) && <h1 className="auth-title">{forgot ? 'Reset your password' : 'Choose a new password'}</h1>}
        {register && <label>Name<input ref={firstInput} name="name" autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} required disabled={busy} /></label>}
        {!reset && <label>Email<input ref={register ? undefined : firstInput} name="email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required disabled={busy} /></label>}
        {!forgot && <label>{reset ? 'New password' : 'Password'}<input ref={reset ? firstInput : undefined} name="password" type="password" autoComplete={register || reset ? 'new-password' : 'current-password'} minLength={register || reset ? 6 : undefined} value={password} onChange={event => setPassword(event.target.value)} required disabled={busy} /></label>}
        {reset && <label>Confirm password<input name="confirmation" type="password" autoComplete="new-password" minLength={6} value={confirmation} onChange={event => setConfirmation(event.target.value)} required disabled={busy} /></label>}
        {!register && !forgot && !reset && <button type="button" className="auth-forgot" onClick={() => switchTo('/forgot-password')} disabled={busy}>Forgot password?</button>}
        <div className="auth-feedback">
          {((errorMode === mode && error) || connectionError) && <p role="alert">{(errorMode === mode && error) || connectionError}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
        </div>
      </div>
      <div className="home-auth-actions">
        {register ? <><button type="button" className="auth-primary" disabled={busy} onClick={() => switchTo('/login')}>SIGN IN</button><button type="submit" className="auth-secondary" disabled={busy || Boolean(connectionError)}>{busy ? 'REGISTERING…' : 'REGISTER'}</button></> : <>
          <button type="submit" className="auth-primary" disabled={busy || Boolean(connectionError)}>{busy ? 'PLEASE WAIT…' : forgot ? 'SEND RESET LINK' : reset ? 'SAVE PASSWORD' : 'SIGN IN'}</button>
          <button type="button" className="auth-secondary" disabled={busy} onClick={() => switchTo(forgot || reset ? '/login' : '/register')}>{forgot || reset ? 'BACK TO SIGN IN' : 'REGISTER'}</button>
        </>}
      </div>
    </form>
  </section>
}
