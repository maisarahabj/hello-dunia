import { useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import Art from '../components/ui/Art.jsx'
import { ASSETS } from '../lib/assets.js'
import JourneyPanel from '../features/analytics/JourneyPanel.jsx'
import { adminQuery, downloadAdminCsv } from '../features/admin/adminService.js'
import { useAdminReport } from '../features/admin/useAdminReport.js'
import { AdminOverview, AdminLearners, AdminActivities, AdminErrors, AdminIndividual } from '../features/admin/AdminViews.jsx'
import '../styles/myProgress.css'
import '../styles/adminAnalytics.css'

const tabs = [['overview', 'Overview'], ['learners', 'Learners'], ['activities', 'Activity Analysis'], ['errors', 'Error Analysis']]
const paths = { overview: '/api/admin/learning-analytics', learners: '/api/admin/learners', activities: '/api/admin/activities/analytics', errors: '/api/admin/errors/analytics' }
const exportNames = { overview: ['overall_summary'], learners: ['learner_summary', 'progression_matrix'], activities: ['activity_analysis', 'phase_comparison'], errors: ['error_analysis'] }
const defaults = { range: 'all', world: '', level: '', phase: '', activity: '', search: '', sort: 'name', direction: 'asc', page: 1, pageSize: 20, includeExcluded: false }

export default function AdminAnalyticsPage({ user, profile, learnerId = null, onForbidden }) {
  const [tab, setTab] = useState('overview'), [filters, setFilters] = useState(defaults), [exportState, setExportState] = useState({ busy: false, error: '' })
  const activeTab = learnerId ? 'learners' : tab
  const reportFilters = learnerId ? { range: filters.range, includeExcluded: filters.includeExcluded } : filters
  const path = `${learnerId ? `/api/admin/learners/${encodeURIComponent(learnerId)}/analytics` : paths[activeTab]}?${adminQuery(reportFilters)}`
  const { data, curriculum, error, retry } = useAdminReport(path, onForbidden)
  const update = changes => setFilters(previous => ({ ...previous, ...changes }))
  const openLearner = id => navigate(`/admin/learners/${encodeURIComponent(id)}`)
  function switchTab(value) { setTab(value); if (learnerId) navigate('/admin') }
  async function exportReport(name) {
    setExportState({ busy: true, error: '' })
    try { await downloadAdminCsv(name, learnerId ? { ...reportFilters, learner: learnerId } : filters); setExportState({ busy: false, error: '' }) }
    catch (error) { setExportState({ busy: false, error: error.message }); if (error.status === 403) onForbidden?.() }
  }
  return <LearnerLayout user={user} data={{ profile }} className="journey-layout admin-layout" administrator>
    <div className="journey-scroll admin-scroll" role="region" tabIndex={0} aria-label="Admin Analytics Dashboard">
      <header className="journey-heading"><Art src={ASSETS.shared.icons.navigation.achievements} width={40} height={38} naturalWidth={260} /><div><h1>Admin Analytics Dashboard</h1><p>Recorded learning progress, coding patterns and opportunities for support.</p></div><span className="admin-label">ADMINISTRATOR</span></header>
      <nav className="admin-tabs" role="tablist" aria-label="Admin analytics sections">{tabs.map(([value, label], index) => <button key={value} role="tab" id={`admin-tab-${value}`} aria-selected={activeTab === value} aria-controls="admin-report-panel" tabIndex={activeTab === value ? 0 : -1} onClick={() => switchTab(value)} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; switchTab(tabs[next][0]); document.getElementById(`admin-tab-${tabs[next][0]}`)?.focus() } }}>{label}</button>)}</nav>
      <div className="journey-filter-bar admin-filters" aria-label="Admin report filters">
        <label>Execution period<select value={filters.range} onChange={event => update({ range: event.target.value, page: 1 })}><option value="all">All time</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select></label>
        {!learnerId && <>
          <label>Dunia<select value={filters.world} onChange={event => update({ world: event.target.value, level: '', activity: '', page: 1 })}><option value="">All Dunias</option>{curriculum?.worlds.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
          <label>Concept<select value={filters.level} onChange={event => update({ level: event.target.value, activity: '', page: 1 })}><option value="">All concepts</option>{curriculum?.levels.filter(row => !filters.world || row.worldId === filters.world).map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
          <label>Phase<select value={filters.phase} onChange={event => update({ phase: event.target.value, activity: '', page: 1 })}><option value="">Both phases</option><option value="1">Phase 1</option><option value="2">Phase 2</option></select></label>
          <label>Activity<select value={filters.activity} onChange={event => update({ activity: event.target.value, page: 1 })}><option value="">All activities</option>{curriculum?.activities.filter(row => row.active && (!filters.world || row.worldId === filters.world) && (!filters.level || row.levelId === filters.level) && (!filters.phase || row.phase === Number(filters.phase))).map(row => <option key={row.id} value={row.id}>{row.id} · {row.title}</option>)}</select></label>
        </>}
        <label className="admin-exclude-control"><input type="checkbox" checked={filters.includeExcluded} onChange={event => update({ includeExcluded: event.target.checked, page: 1 })} />Include configured development/test accounts</label>
      </div>
      <div className="admin-report-actions">{learnerId && <button className="journey-secondary" onClick={() => { setTab('learners'); navigate('/admin') }}>BACK TO LEARNERS</button>}<button onClick={retry}>REFRESH REPORT</button>{(learnerId ? ['individual_learner_report'] : exportNames[activeTab]).map(name => <button key={name} disabled={!data || exportState.busy} onClick={() => exportReport(name)}>EXPORT {name.replaceAll('_', ' ').toUpperCase()}</button>)}<small>CSV exports use participant IDs and omit names, emails and authentication identifiers.</small></div>
      {exportState.error && <p role="alert" className="journey-error">{exportState.error}</p>}
      <section id="admin-report-panel" className="admin-report-panel" role="tabpanel" aria-labelledby={`admin-tab-${activeTab}`}>
        {error ? <JourneyPanel title="Report unavailable"><p role="alert">{error}</p><button onClick={retry}>TRY AGAIN</button></JourneyPanel> : !data ? <JourneyPanel title="Loading report…"><p role="status">Reading authorised records. No learner data is modified.</p></JourneyPanel> : <>
          {learnerId ? <AdminIndividual data={data} /> : activeTab === 'overview' ? <AdminOverview data={data} onLearner={openLearner} /> : activeTab === 'learners' ? <AdminLearners data={data} filters={filters} onFilters={update} onLearner={openLearner} /> : activeTab === 'activities' ? <AdminActivities data={data} /> : <AdminErrors data={data} />}
          <details className="journey-data-notes"><summary>Report definitions and limitations</summary><ul>{(data.meta?.notes ?? data.notes ?? []).map(note => <li key={note}>{note}</li>)}</ul>{data.meta && <p>Configured test accounts excluded: {data.meta.excludedTestLearners}. Admin accounts excluded: {data.meta.excludedAdminAccounts}. Known infrastructure records excluded: {data.meta.excludedInfrastructureRecords}. Duplicate attempt IDs excluded: {data.meta.duplicateRecords}.</p>}<p>Generated {new Date(data.generatedAt).toLocaleString()}. Dates use UTC; execution time is not learning duration.</p></details>
        </>}
      </section>
    </div>
  </LearnerLayout>
}
