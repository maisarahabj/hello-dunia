import ActivityCompletionSummary from '../../analytics/ActivityCompletionSummary.jsx'
import { DIFFICULTIES } from '../../analytics/journeyNavigation.js'
import TaskContent from './TaskContent.jsx'
import { useEffect, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import Art from '../../../components/ui/Art.jsx'
import ContentRenderer from './ContentRenderer.jsx'
import DuniaAssist from '../../assist/DuniaAssist.jsx'
import { useDuniaAssist } from '../../assist/useDuniaAssist.js'
import { normalizeContent } from '../contentBlocks.js'
import { lessonSteps, lessonText } from '../../../worlds/world-1/level-1/phase-1/phase1Logic.js'

export default function ActivityPanel({ level, activity, completed = false, completedSteps=[], objectives=[], evidence=[], execution=null, userId, extended = false, onToggleExtended }) {
  const variables = level.levelId === 'L2'
  const traffic = activity.activityId === 'L6P1' && !activity.taskStepsJson && !activity.taskDescJson
  const trafficParagraphs = traffic ? lessonText(activity.taskDesc).split(/\n\s*\n/) : []
  const hasLessonHeading = normalizeContent(activity.learnContent)[0]?.type === 'heading'
  const levelIcon = variables ? ASSETS.shared.icons.skills.variables : activity.activityId === 'L5P2' ? ASSETS.shared.icons.skills.boolean : level.levelId === 'L7' ? ASSETS.shared.icons.skills.loops : level.levelId === 'L8' ? ASSETS.shared.icons.skills.arrays : level.levelId === 'L6' ? ASSETS.shared.icons.skills.conditionals : ['L3', 'L4'].includes(level.levelId) ? ASSETS.shared.icons.skills.typeCastings : ASSETS.shared.icons.skills.inputOutput
  const [entry, setEntry] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return { tab: params.get('tab'), difficulty: params.get('difficulty') }
  })
  const [tab, setTab] = useState(entry.tab === 'assist' ? 'assist' : 'task')
  const difficulty = Object.hasOwn(DIFFICULTIES, entry.difficulty) ? DIFFICULTIES[entry.difficulty] : null
  useEffect(() => {
    const open = () => {
      const params = new URLSearchParams(window.location.search)
      setEntry({ tab: params.get('tab'), difficulty: params.get('difficulty') })
      if (params.get('tab') === 'assist') setTab('assist')
    }
    window.addEventListener('popstate', open)
    return () => window.removeEventListener('popstate', open)
  }, [])
  const assist = useDuniaAssist(activity.activityId, tab === 'assist')
  const setDraft = assist.setDraft
  useEffect(() => { if (difficulty) setDraft(difficulty.question) }, [difficulty, setDraft])
  const tabs = [['task', 'YOUR TASK'], ['learn', 'LEARN'], ['assist', 'DUNIA ASSIST']]
  function switchWithKeys(event, index) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : 2)) % 3
    setTab(tabs[next][0])
    document.getElementById(`lesson-tab-${tabs[next][0]}`).focus()
  }
  return <section className={`activity-panel activity-panel-${tab} ${completed ? 'activity-task-completed' : ''} ${onToggleExtended ? 'activity-panel-extendable' : ''} ${extended ? 'activity-panel-extended' : ''}`} aria-label="Lesson information">
    {onToggleExtended && <button type="button" className="panel-extend" aria-expanded={extended} aria-controls="lesson-panel" title={extended ? 'Show the canvas again' : 'Make this tab taller for easier reading'} onClick={onToggleExtended}>{extended ? 'RESET TAB' : 'EXPAND TAB'}</button>}
    <div className="activity-tabs" role="tablist" aria-label="Lesson tabs">
      {tabs.map(([value, label], index) => <button key={value} role="tab" id={`lesson-tab-${value}`} aria-selected={tab === value} aria-controls="lesson-panel" tabIndex={tab === value ? 0 : -1} onKeyDown={event => switchWithKeys(event, index)} onClick={() => setTab(value)}>{label}</button>)}
    </div>
    <div className="activity-panel-body" id="lesson-panel" role="tabpanel" aria-labelledby={`lesson-tab-${tab}`}>
      <h1 className="activity-heading type-heading-1">{tab === 'assist' ? <Art src={ASSETS.shared.icons.homepage.assistant} width={30} height={37} naturalWidth={103} /> : <Art src={levelIcon} width={46} height={45} naturalWidth={variables ? 208 : 207} />}<span>{tab === 'assist' ? 'Dunia Assist' : ['L6','L7','L8'].includes(level.levelId) && activity.phase===2 ? activity.title : level.levelId === 'L6' ? activity.title : level.title}</span></h1>
      {tab === 'learn' && <div className="lesson-learn">{!hasLessonHeading && <h2 className="type-heading-2">{activity.title}</h2>}<ContentRenderer content={activity.learnContent} paragraphSeparator={variables ? /\n\s*\n|\n(?=In Java,|Think of a variable)/ : undefined} /></div>}
      {tab === 'assist' && difficulty && <p className="assist-journey-context">From My Coding Journey: {difficulty.label}. A suggested question is ready below; send it when you are ready.</p>}
      {tab === 'task' && <div className={`lesson-task ${['L7P2','L8P2'].includes(activity.activityId)?'ammo-steps':''}`}>
        {completed && userId && <ActivityCompletionSummary />}
        {traffic ? <>
          <h2 className="type-heading-2 traffic-task-title">{trafficParagraphs[0]}</h2>
          <p>{trafficParagraphs[1]}</p>
          <ol className="task-steps traffic-task-steps">{lessonSteps(activity.taskSteps).slice(0, 4).map((step, index) => <li key={index}><span className="step-number" aria-hidden="true">{index + 1}</span><span>{step.replace('Java code', 'pseudocode')}</span></li>)}</ol>
          <h3 className="type-heading-2 traffic-think">Something to think about</h3>
          <p>{trafficParagraphs[2]}</p>
          <p className="traffic-completion">{lessonSteps(activity.taskSteps)[4]?.replace('to unlock Phase 2.', 'to complete Phase 1.')}</p>
        </> : <>
        <div className="task-goal"><Art src={activity.activityId === 'L2P2' ? ASSETS.shared.icons.homepage.code : ASSETS.shared.icons.homepage.pointer} width={activity.activityId === 'L2P2' ? 40 : 25} height={34} /><p>{activity.taskGoal}</p></div>
        <TaskContent activity={activity} completed={completed} completedSteps={completedSteps} objectives={objectives} evidence={evidence} execution={execution} />
        </>}
      </div>}
      {tab === 'assist' && <DuniaAssist assist={assist} />}
    </div>
  </section>
}
