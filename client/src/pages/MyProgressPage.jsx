import JourneyAchievements from '../features/analytics/JourneyAchievements.jsx'
import JourneyPanel from '../features/analytics/JourneyPanel.jsx'
import { percentage } from '../features/analytics/format.js'
import { useState } from 'react'
import { navigate } from '../app/router.js'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import Art from '../components/ui/Art.jsx'
import { ASSETS } from '../lib/assets.js'
import { useLearningAnalytics } from '../features/analytics/useLearningAnalytics.js'
import { analyticsLayoutData } from '../features/analytics/analyticsService.js'
import { openJourneyAssist } from '../features/analytics/journeyNavigation.js'
import { ExecutionOutcomeChart, ExecutionTrendChart } from '../features/analytics/JourneyCharts.jsx'
import '../styles/myProgress.css'

const phaseText = row => row.total ? `${row.completed}/${row.total} completed` : 'Not required'

export default function MyProgressPage({ user = null }) {
  const [range, setRange] = useState('all'), [world, setWorld] = useState(''), [concept, setConcept] = useState('')
  const { data, error, retry } = useLearningAnalytics(user?.id, { range, world, concept })
  const shell = analyticsLayoutData(data)
  const conceptRows = data?.concepts.filter(row => (!world || row.worldId === world) && (!concept || row.id === concept)) ?? []
  const worldName = id => data.worlds.find(row => row.id === id)?.title ?? id
  return <LearnerLayout user={user} data={shell} className="journey-layout">
    <div className="journey-scroll" tabIndex={0} role="region" aria-label="My Coding Journey">
      <header className="journey-heading"><Art src={ASSETS.shared.icons.navigation.achievements} width={40} height={38} naturalWidth={260} /><div><h1>My Coding Journey</h1><p>See what you have explored, celebrate your progress and choose your next move.</p></div></header>
      {!user ? <>
        <JourneyPanel title="Your Java adventure, in one place" className="journey-guest">
          <Art src={ASSETS.shared.icons.homepage.assistant} width={80} height={99} naturalWidth={103} /><div><p>Sign in to see your own learning progress, coding discoveries and achievements.</p><p className="journey-note">Dashboard preview — no learner statistics are shown.</p><div className="journey-actions"><button onClick={() => navigate('/login')}>SIGN IN</button><button className="journey-secondary" onClick={() => navigate('/register')}>REGISTER</button></div></div>
        </JourneyPanel>
        <div className="journey-two-column">{['Your Learning Progress', 'Coding Performance', 'Your Java Concepts', 'Your Achievements'].map(title => <JourneyPanel title={title} key={title}><p className="journey-empty">Your personal {title.toLowerCase()} will appear here after you sign in and start exploring.</p></JourneyPanel>)}</div>
      </> : !data ? <JourneyPanel title={error ? 'Your journey could not load' : 'Loading your journey…'}><p role={error ? 'alert' : 'status'}>{error || 'Gathering your saved activities and code runs.'}</p>{error && <button onClick={retry}>TRY AGAIN</button>}</JourneyPanel> : <>
        {error && <p className="journey-error" role="alert">{error} <button onClick={retry}>TRY AGAIN</button></p>}
        <div className="journey-overview-grid">
          <JourneyPanel title="Your Learning Progress">
            <div className="journey-welcome"><Art src={ASSETS.shared.icons.homepage.assistant} width={55} height={68} naturalWidth={103} /><div><h3>{data.overview.allCompleted ? `Look how far you have come, ${data.overview.displayName}!` : `Keep exploring, ${data.overview.displayName}!`}</h3><p>{data.overview.completed} of {data.overview.total} required activities completed <strong>({percentage(data.overview.percentage)})</strong></p></div></div>
            <progress className="journey-completion-bar" value={data.overview.completed} max={data.overview.total || 1} aria-label="Overall activity completion" />
            <div className="journey-overview-bottom"><span><strong>{data.overview.xp} XP</strong> · Coder rank {data.overview.rank}<small>{data.overview.xpToNextRank} XP to your next rank. Rewards celebrate completion, not speed.</small></span><button disabled={!data.overview.resumeId} onClick={() => navigate(`/activities/${data.overview.resumeId}`)}>{data.overview.allCompleted ? 'REVISIT ACTIVITIES' : 'CONTINUE LEARNING'}</button></div>
          </JourneyPanel>
          <JourneyPanel title="Learning Performance Indicator" className="journey-index">
            <strong className="journey-index-value">{data.overview.performanceIndex.value == null ? 'Not enough data yet.' : `${data.overview.performanceIndex.value} / 100`}</strong>
            <p className="journey-note">Experimental feedback for your journey. This is not an exam grade or a Java proficiency score.</p>
            <details><summary title={`${data.configuration.weights.completion * 100}% completion + ${data.configuration.weights.execution * 100}% execution success + ${data.configuration.weights.recovery * 100}% recovery; recovery is omitted when no errors occurred. At least ${data.overview.performanceIndex.minimumAttempts} runs are required.`}>How is this calculated?</summary><p>{data.configuration.weights.completion * 100}% completion + {data.configuration.weights.execution * 100}% execution success + {data.configuration.weights.recovery * 100}% error recovery. When no programming errors have occurred, the recovery weight is left out and the remaining weights are normalised. At least {data.overview.performanceIndex.minimumAttempts} code runs are needed. Uses all-time data and does not unlock activities.</p></details>
          </JourneyPanel>
        </div>
        <div className="journey-filter-bar" aria-label="Practice history filters"><strong>Practice history</strong><label>Period<select value={range} onChange={event => setRange(event.target.value)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All time</option></select></label><label>Dunia<select value={world} onChange={event => { setWorld(event.target.value); setConcept('') }}><option value="">All Dunias</option>{data.worlds.map(row => <option value={row.id} key={row.id}>{row.title}</option>)}</select></label><label>Concept<select value={concept} onChange={event => setConcept(event.target.value)}><option value="">All concepts</option>{data.concepts.filter(row => !world || row.worldId === world).map(row => <option value={row.id} key={row.id}>{row.title}</option>)}</select></label><small>Completion, XP and achievements always use all-time progress. Dates use UTC.</small></div>
        <JourneyPanel title="Coding Performance"><div className="journey-stat-grid">{[['Total code executions', data.stats.total], ['Successful executions', data.stats.successful], ['Validation passes', data.stats.validationPasses], ['Programming errors', data.stats.programmingErrors], ['Execution success rate', percentage(data.stats.successRate)], ['Validation pass rate', percentage(data.stats.validationRate)]].map(([label, value]) => <div className="journey-stat" key={label}><strong>{value}</strong><span>{label}</span></div>)}</div><p className="journey-note">A run can work before every task objective is met. Each attempt is a chance to explore another idea.</p></JourneyPanel>
        <div className="journey-two-column">
          <JourneyPanel title="Execution Breakdown"><ExecutionOutcomeChart stats={data.stats} /></JourneyPanel>
          <JourneyPanel title="Coding Performance Over Time"><ExecutionTrendChart trend={data.trend} /></JourneyPanel>
        </div>
        <JourneyPanel title="Your Java Concepts"><p className="journey-note">Phase completion includes every required activity in that phase. Run counts follow your history filters.</p><div className="journey-table-scroll" tabIndex={0} role="region" aria-label="Java concept progression"><table><thead><tr>{['Dunia', 'Level / concept', 'Phase 1', 'Phase 2', 'Objectives', 'Code runs', 'Successful', 'Validation passes', 'Status', 'Revisit'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{conceptRows.map(row => <tr key={row.id}><td>{worldName(row.worldId)}</td><th scope="row">{row.title}</th>{row.phases.map(phase => <td key={phase.phase}>{phaseText(phase)}</td>)}<td>{row.objectives ? <>{row.objectives.completed}/{row.objectives.total}{row.objectives.partialCoverage && <small>Tracked objectives only</small>}</> : 'Not tracked'}</td><td>{row.stats.total}</td><td>{row.stats.successful}</td><td>{row.stats.validationPasses}</td><td><span className={`journey-status ${row.status.toLowerCase().replaceAll(' ', '-')}`}>{row.status}</span></td><td><button disabled={!row.revisitId} onClick={() => navigate(`/activities/${row.revisitId}`)}>OPEN</button></td></tr>)}</tbody></table></div>
          {data.activities.some(row => !row.active && row.stats.total > 0) && <details><summary>Archived activity history</summary><ul>{data.activities.filter(row => !row.active && row.stats.total > 0).map(row => <li key={row.id}>{row.title}: {row.stats.total} runs, {row.stats.validationPasses} validation passes. This activity is not a current completion requirement.</li>)}</ul></details>}
        </JourneyPanel>
        <div className="journey-two-column">
          <JourneyPanel title="Debugging Journey"><div className="journey-debug-totals"><span><strong>{data.stats.compilationErrors}</strong> compilation errors</span><span><strong>{data.stats.runtimeErrors}</strong> runtime errors</span><span><strong>{percentage(data.recovery.rate)}</strong> recovery rate</span></div><p>{data.recovery.recovered.length} of {data.recovery.activitiesWithErrors} activities with programming errors later had a validation pass.</p><p className="journey-note">This recognises progress; it does not prove the same error was corrected independently. More attempts do not mean less learning.</p>
            {data.errors.length ? <><h3>Ideas to revisit</h3><ul>{data.errors.slice(0, 5).map(row => <li key={row.category}>{row.category.replaceAll('_', ' ')} — {row.count}</li>)}</ul></> : <p className="journey-empty">No programming errors recorded in this view.</p>}
            {data.recovery.recovered.length > 0 && <details><summary>See your recovery activities</summary><ul>{data.recovery.recovered.map(row => <li key={row.activityId}>{data.activities.find(activity => activity.id === row.activityId)?.title ?? row.activityId}</li>)}</ul></details>}
          </JourneyPanel>
          <JourneyPanel title="Recommended Practice">{data.recommendations.length ? <div className="journey-recommendations">{data.recommendations.map(row => <article key={`${row.activityId}:${row.reason}`}><h3>{row.title}</h3><p>{row.text}</p><div className="journey-actions"><button onClick={() => navigate(`/activities/${row.activityId}`)}>REVISIT ACTIVITY</button><button className="journey-secondary" onClick={() => openJourneyAssist(row.activityId, row.reason)}>ASK DUNIA ASSIST</button></div></article>)}</div> : <p className="journey-empty">Your next practice idea will appear as you explore available activities.</p>}<p className="journey-note">Based on your saved history. Opening Dunia Assist will not send a message.</p></JourneyPanel>
        </div>
        <JourneyPanel title="Your Achievements"><p className="journey-note">Completion rewards count once. Errors, hints and Dunia Assist never deduct XP.</p><JourneyAchievements achievements={data.achievements} /></JourneyPanel>
        <details className="journey-data-notes"><summary>About your journey data</summary><ul>{data.dataQuality.notes.map(note => <li key={note}>{note}</li>)}</ul><p>Known infrastructure records excluded: {data.dataQuality.excludedAttempts}. Duplicate attempt IDs excluded: {data.dataQuality.duplicateRecords}. Learning time and hint/AI usage are not estimated.</p></details>
      </>}
    </div>
  </LearnerLayout>
}
