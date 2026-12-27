import { navigate } from '../../app/router.js'

export default function ActivityCompletionSummary() {
  return <section className="activity-completion-summary" aria-label="Activity completion summary">
    <h2>Activity completed</h2>
    <button onClick={() => navigate('/my-progress')}>View my progress</button>
  </section>
}
