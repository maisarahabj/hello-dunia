import {createRoot} from 'react-dom/client'
import LoopWorkspace from './src/features/learning/components/LoopWorkspace.jsx'
import LearnerLayout from './src/components/layout/LearnerLayout.jsx'
import PhaseHeading from './src/features/learning/components/PhaseHeading.jsx'
import {mapActivity} from './src/models/activityModel.js'
import rows from '../docs/phase1-reference.json'
import './src/styles/global.css'
import './src/styles/typography.css'
import './src/styles/homepage.css'
import './src/styles/activity.css'
import './src/styles/casting.css'
window.loopEvidence=[]
createRoot(document.getElementById('root')).render(<LearnerLayout user={{email:'Preview'}} className="activity-layout casting-layout"><PhaseHeading phase={1} level={{levelId:'L7',worldId:'W2'}}/><LoopWorkspace activity={mapActivity(rows.find(r=>r.activity_id==='L7P1'))} onEvidence={e=>window.loopEvidence.push(e)}/></LearnerLayout>)
