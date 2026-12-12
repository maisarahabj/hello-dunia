import { useEffect, useRef, useState } from 'react'
import { ASSETS } from '../../../lib/assets.js'
import Art from '../../../components/ui/Art.jsx'
import ContentRenderer from './ContentRenderer.jsx'
import { normalizeContent } from '../contentBlocks.js'
import { lessonSteps, lessonText } from '../../../worlds/world-1/level-1/phase-1/phase1Logic.js'

function AssistPanel({ question, setQuestion, messages, setMessages }) {
  const transcript = useRef(null)
  useEffect(() => { transcript.current.scrollTop = transcript.current.scrollHeight }, [messages])
  function send(event) {
    event.preventDefault()
    const text = question.trim()
    if (!text) return
    setMessages(items => [...items, { role: 'YOU', text }, { role: 'DUNIA ASSIST', text: 'Dunia Assist is not connected yet. You can explore the Learn tab or use the lesson hints for help.' }])
    setQuestion('')
  }
  return <div className="assist-content">
    <div className="assist-transcript" ref={transcript} role="log" aria-live="polite" aria-label="Dunia Assist conversation">
      {messages.map((message, index) => <div className="assist-message" key={index}><strong>{message.role}</strong><p>{message.text}</p></div>)}
    </div>
    <form className="assist-form" onSubmit={send}><input aria-label="Ask Dunia Assist" placeholder="Ask me . . ." maxLength={500} value={question} onChange={event => setQuestion(event.target.value)} /><button disabled={!question.trim()}>SEND</button></form>
    <p className="assist-status">● AI CONNECTION COMING SOON // CURRENT LESSON ONLY</p>
  </div>
}

export default function ActivityPanel({ level, activity }) {
  const variables = level.levelId === 'L2'
  const traffic = activity.activityId === 'L6P1'
  const trafficParagraphs = traffic ? lessonText(activity.taskDesc).split(/\n\s*\n/) : []
  const hasLessonHeading = normalizeContent(activity.learnContent)[0]?.type === 'heading'
  const levelIcon = variables ? ASSETS.shared.icons.skills.variables : level.levelId === 'L6' ? ASSETS.shared.icons.skills.conditionals : level.levelId === 'L3' ? ASSETS.shared.icons.skills.typeCastings : ASSETS.shared.icons.skills.inputOutput
  const [tab, setTab] = useState('task')
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const tabs = [['task', 'YOUR TASK'], ['learn', 'LEARN'], ['assist', 'DUNIA ASSIST']]
  function switchWithKeys(event, index) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : 2)) % 3
    setTab(tabs[next][0])
    document.getElementById(`lesson-tab-${tabs[next][0]}`).focus()
  }
  return <section className={`activity-panel activity-panel-${tab}`} aria-label="Lesson information">
    <div className="activity-tabs" role="tablist" aria-label="Lesson tabs">
      {tabs.map(([value, label], index) => <button key={value} role="tab" id={`lesson-tab-${value}`} aria-selected={tab === value} aria-controls="lesson-panel" tabIndex={tab === value ? 0 : -1} onKeyDown={event => switchWithKeys(event, index)} onClick={() => setTab(value)}>{label}</button>)}
    </div>
    <div className="activity-panel-body" id="lesson-panel" role="tabpanel" aria-labelledby={`lesson-tab-${tab}`}>
      <h1 className="activity-heading type-heading-1">{tab === 'assist' ? <Art src={ASSETS.shared.icons.homepage.assistant} width={47} height={58} naturalWidth={103} /> : <Art src={levelIcon} width={46} height={45} naturalWidth={variables ? 208 : 207} />}<span>{tab === 'assist' ? 'Dunia Assist' : level.title}</span></h1>
      {tab === 'learn' && <div className="lesson-learn">{!hasLessonHeading && <h2 className="type-heading-2">{activity.title}</h2>}<ContentRenderer content={activity.learnContent} paragraphSeparator={variables ? /\n\s*\n|\n(?=In Java,|Think of a variable)/ : undefined} /></div>}
      {tab === 'task' && <div className="lesson-task">
        {traffic ? <>
          <h2 className="type-heading-2 traffic-task-title">{trafficParagraphs[0]}</h2>
          <p>{trafficParagraphs[1]}</p>
          <ol className="task-steps traffic-task-steps">{lessonSteps(activity.taskSteps).slice(0, 4).map((step, index) => <li key={index}><span className="step-number" aria-hidden="true">{index + 1}</span><span>{step.replace('Java code', 'pseudocode')}</span></li>)}</ol>
          <h3 className="type-heading-2 traffic-think">Something to think about</h3>
          <p>{trafficParagraphs[2]}</p>
          <p className="traffic-completion">{lessonSteps(activity.taskSteps)[4]?.replace('to unlock Phase 2.', 'to complete Phase 1.')}</p>
        </> : <>
        <div className="task-goal"><Art src={activity.activityId === 'L2P2' ? ASSETS.shared.icons.homepage.code : ASSETS.shared.icons.homepage.pointer} width={activity.activityId === 'L2P2' ? 40 : 25} height={34} /><p>{activity.taskGoal}</p></div>
        <p className="task-introduction">Follow these steps:</p>
        <ol className="task-steps">{lessonSteps(activity.taskSteps).map((step, index) => <li key={index}><span className="step-number" aria-hidden="true">{index + 1}</span><span>{step}</span></li>)}</ol>
        <p className="task-description">{lessonText(activity.taskDesc)}</p>
        </>}
      </div>}
      {tab === 'assist' && <AssistPanel question={question} setQuestion={setQuestion} messages={messages} setMessages={setMessages} />}
    </div>
  </section>
}
