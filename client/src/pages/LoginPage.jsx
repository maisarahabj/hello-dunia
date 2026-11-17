import AppLink from '../components/ui/AppLink.jsx'
export default function LoginPage() {
  return <section className="content-page narrow"><p className="eyebrow">AUTHENTICATION / NEXT STAGE</p><h1>SIGN IN</h1><div className="placeholder-panel"><h2>Login UI reserved</h2><p>Your two test accounts already exist in Supabase Auth. The actual login and registration forms will be implemented after we approve the interface design.</p><p>The <code>src/lib/supabaseClient.js</code> and <code>src/features/auth/authService.js</code> files are prepared for that connection.</p></div><AppLink className="text-link" to="/">Back to overview</AppLink></section>
}
