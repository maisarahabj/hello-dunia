import AppLink from '../components/ui/AppLink.jsx'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'

const checklist = [
  ['01', 'Core framework', 'React + Vite and shared application folders'],
  ['02', 'Supabase preparation', 'Tables already created in your remote project'],
  ['03', 'Visual engine', 'Phaser canvas wrapper and scene test route'],
  ['04', 'Learning features', 'World, level, phase, and services folders'],
]
export default function HomePage() {
  return (
    <>
      <section className="intro">
        <p className="eyebrow">BUILD 0.1 / PROJECT FOUNDATION</p>
        <h1>HELLO <em>DUNIA.</em></h1>
        <p className="intro-copy">A visual learning platform for beginner Java programmers. This is a temporary environment-check page, not your final homepage design.</p>
        <div className="actions"><AppLink className="btn btn-primary" to="/worlds">View world structure</AppLink><AppLink className="btn btn-outline" to="/dev/scene">Test Phaser canvas</AppLink></div>
      </section>
      <section className="status-grid" aria-label="Environment overview">
        <div className="stat"><span>WORLDS</span><strong>03</strong><small>Data model</small></div>
        <div className="stat"><span>LEVELS</span><strong>12</strong><small>4 per world</small></div>
        <div className="stat"><span>PHASES</span><strong>24</strong><small>2 per level</small></div>
        <div className="stat"><span>SUPABASE</span><strong className="status-text">{isSupabaseConfigured ? 'SET' : 'PENDING'}</strong><small>{isSupabaseConfigured ? 'Client configured' : 'Set .env.local'}</small></div>
      </section>
      <section className="section-heading"><p className="eyebrow">PROJECT ORGANISATION</p><h2>A FOUNDATION BUILT FOR REUSE</h2><p>These modules are set up to give each responsibility a clear place. Functionality is added only when we are ready to build it.</p></section>
      <div className="step-grid">{checklist.map(([number,title,description]) => <article className="step" key={number}><span>{number}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
      <p className="next-note">NEXT: Add approved visual assets, design the real homepage, then connect the login flow to your existing profiles.</p>
    </>
  )
}
