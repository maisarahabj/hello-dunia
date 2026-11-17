import AppLink from '../components/ui/AppLink.jsx'
// This preview only documents your curriculum structure. Remote data loading is next.
const worlds = [
  { id: 'W1', name: 'The Basics', levels: ['L1 · Input & Output', 'L2 · Variables & Data Types', 'L3 · Casting & Operators', 'L4 · Math & Strings'] },
  { id: 'W2', name: 'The Logic', levels: ['L5 · Booleans', 'L6 · If Statements & Switch', 'L7 · Loops', 'L8 · Arrays'] },
  { id: 'W3', name: 'Object-Oriented Programming', levels: ['L9 · OOP', 'L10 · Constructors', 'L11 · Encapsulation', 'L12 · Inheritance'] },
]
export default function WorldsPage() {
  return <section className="content-page"><p className="eyebrow">CURRICULUM / STRUCTURE PREVIEW</p><h1>WORLD DIRECTORY</h1><p className="muted">These labels are a local structural preview, not a live Supabase request. Detailed activities currently exist for L1 and L2 only.</p><div className="world-grid">{worlds.map(world=><article className="world-card" key={world.id}><div className="world-top"><span className="pill">{world.id}</span><span>4 LEVELS</span></div><h2>{world.name}</h2><ol>{world.levels.map(level=><li key={level}>{level}</li>)}</ol><small>{world.id==='W1' ? 'L1 and L2 content available in Supabase' : 'Activity content pending'}</small></article>)}</div><AppLink to="/" className="text-link">Back to overview</AppLink></section>
}
