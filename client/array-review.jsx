import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import ArrayWorkspace from './src/features/learning/components/ArrayWorkspace.jsx'
import LearnerLayout from './src/components/layout/LearnerLayout.jsx'
import PhaseHeading from './src/features/learning/components/PhaseHeading.jsx'
import {mapActivity} from './src/models/activityModel.js'
import rows from '../docs/phase1-reference.json'
import './src/styles/global.css'
import './src/styles/typography.css'
import './src/styles/homepage.css'
import './src/styles/activity.css'
import './src/styles/casting.css'
window.arrayEvidence=[]
// ?saved=["pig",null,null,null,null] previews a returning learner.
const saved = new URLSearchParams(location.search).get('saved')
createRoot(document.getElementById('root')).render(<StrictMode><LearnerLayout user={{email:'Preview'}} className="activity-layout casting-layout"><PhaseHeading phase={1} level={{levelId:'L8',worldId:'W2'}}/><ArrayWorkspace activity={mapActivity(rows.find(r=>r.activity_id==='L8P1'))} initialEvidence={saved ? [{ kind: 'array', values: JSON.parse(saved) }] : []} onEvidence={e=>window.arrayEvidence.push(e)}/></LearnerLayout></StrictMode>)
