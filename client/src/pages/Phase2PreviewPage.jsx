import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import { useDashboard } from '../features/learning/useDashboard.js'

export default function Phase2PreviewPage({ user }) {
  const { data } = useDashboard(user.id)
  return <LearnerLayout user={user} data={data} className="activity-layout">
    <span className="phase-badge">PHASE 2</span>
    <section className="phase-preview"><h1 className="type-heading-1">Input &amp; Output · Phase 2</h1><p className="type-description">The Java workspace is coming next.</p><button className="mustard-button" onClick={() => navigate('/activities/L1P1')}>BACK TO PHASE 1</button></section>
  </LearnerLayout>
}
