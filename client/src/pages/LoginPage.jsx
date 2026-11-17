import { useState } from 'react'
import { signIn } from '../features/auth/authService.js'
import { ASSETS } from '../lib/assets.js'

export default function LoginPage({ connectionError = '' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { await signIn(email.trim(), password) }
    catch (error) { setError(error.message) }
    finally { setBusy(false) }
  }
  return <main className="login-page">
    <div className="login-brand"><img src={ASSETS.shared.branding.hello} alt="Hello" /><img src={ASSETS.shared.branding.dunia} alt="Dunia" /></div>
    <form className="login-card" onSubmit={submit}>
      <h1 className="type-heading-1">Welcome back!</h1>
      <p className="type-description">Sign in to continue your Java journey.</p>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required disabled={busy} />
      <label htmlFor="password">Password</label>
      <input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required disabled={busy} />
      {(error || connectionError) && <p className="form-error" role="alert">{error || connectionError}</p>}
      <button className="mustard-button" disabled={busy || Boolean(connectionError)}>{busy ? 'Signing in…' : 'SIGN IN'}</button>
    </form>
  </main>
}
