import { taskStepCompletion, tracksTaskSteps } from '../taskStepProgress.js'
import ContentRenderer from './ContentRenderer.jsx'
import { taskBlocks } from '../../../../../shared/taskContent.mjs'
import { lessonSteps, lessonText } from '../../../worlds/world-1/level-1/phase-1/phase1Logic.js'

export default function TaskContent({ activity, completed = false, completedSteps = [], objectives = [], evidence = [], execution = null }) {
  const itemArray=activity.activityId==='L8P2'
  const current=['fill','replace','access'].findIndex(id=>!completedSteps.includes(id))
  const blocks = taskBlocks(activity.taskStepsJson)
  const legacySteps = blocks.length ? [] : lessonSteps(activity.taskSteps)
  const complete = taskStepCompletion(activity.activityId, blocks.length || legacySteps.length, { completed, completedSteps, objectives, evidence, execution })
  const steps = blocks.map((block,index)=>({...block,locked:itemArray&&current>=0&&index>current,complete:complete[index]}))
  const description = taskBlocks(activity.taskDescJson)
  return <div className={tracksTaskSteps(activity.activityId) ? 'task-step-tracking' : undefined}>
    {itemArray&&<p role="status" className="task-introduction">{current<0?'All three objectives completed. Free exploration is unlocked.':`Current objective: ${current+1} of 3. Complete each objective in order.`}</p>}
    <p className="task-introduction">Follow these steps:</p>
    {steps.length ? <div className="structured-task-steps"><ContentRenderer content={steps}/></div> : <ol className="task-steps">{legacySteps.map((step, index) => <li key={index} aria-label={`Step ${index + 1}${complete[index] ? ' completed' : ''}`}><span className="step-number" data-complete={complete[index]} aria-hidden="true">{index + 1}</span><span>{step}</span></li>)}</ol>}
    {description.length ? <div className="structured-task-description"><ContentRenderer content={description}/></div> : <p className="task-description">{lessonText(activity.taskDesc)}</p>}
  </div>
}
