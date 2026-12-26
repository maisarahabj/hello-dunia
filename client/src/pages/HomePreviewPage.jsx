import { useState } from 'react'
import LearnerLayout from '../components/layout/LearnerLayout.jsx'
import HomePreviewGame from '../components/home/HomePreviewGame.jsx'
import InstructionPanel from '../components/home/InstructionPanel.jsx'
import WorldTray from '../components/home/WorldTray.jsx'
import Art from '../components/ui/Art.jsx'
import { ASSETS } from '../lib/assets.js'
import { navigate } from '../app/router.js'
import '../styles/homePreview.css'
const worlds=[{worldId:'W1',title:'The Basics',description:'Start your journey with Java fundamentals. Learn the building blocks of every program.',isActive:true},{worldId:'W2',title:'Logic',description:'Make decisions and repeat actions. Build smart and dynamic programs.',isActive:true},{worldId:'W3',title:'OOP',description:'Think in objects. Build bigger, better and reusable programs.',isActive:false}]
const levels=worlds.flatMap((world,index)=>Array.from({length:4},(_,i)=>({levelId:`L${index*4+i+1}`,worldId:world.worldId,title:['Input & Output','Variables','Type Casting','Operators','Booleans','Conditionals','Loops','Arrays'][index*4+i]??'Coming soon',isActive:world.isActive})))
const activities=levels.map(level=>({activity_id:`${level.levelId}P1`,level_id:level.levelId,is_active:level.isActive}))
const data={profile:{displayName:'Rayam'},worlds,levels,activities,progress:levels.slice(0,5).map(level=>({activityId:`${level.levelId}P1`,status:'completed'})).concat({activityId:'L6P1',status:'unlocked'})}
export default function HomePreviewPage({user}){
 const [tab,setTab]=useState('instructions'),[expanded,setExpanded]=useState(false)
 return <LearnerLayout user={user} data={data} className="home-preview-layout">
  <img className="home-preview-face" src={`${import.meta.env.BASE_URL}assets/shared/characters/avatar/face_only.png`} alt="Dunia welcomes you"/>
  <div className="welcome-speeches" aria-label="Welcome messages"><p>Hello! Welcome Rayam!! :)</p><p>Choose a world below to begin/continue learning.</p><p>Below is what you will end up finishing</p></div>
  <HomePreviewGame/>
  <section className="welcome-panel" aria-label="Sample learning progress"><Art className="welcome-bot" src={ASSETS.shared.icons.homepage.assistant} width={103} height={127}/><h1 className="type-heading-1">Welcome, Rayam!</h1><p className="type-description">Great to see you again! Keep learning, keep building and become a coding hero.</p><div className="overall-progress"><div><strong>Level 4</strong><span><Art src={ASSETS.shared.icons.homepage.star} width={28} height={24} naturalWidth={281}/><strong>620/1000 XP</strong></span></div><progress value={620} max={1000} aria-label="Sample experience points"/></div></section>
  <InstructionPanel tab={tab} onTabChange={setTab} preview/>
  <WorldTray data={data} expanded={expanded} onToggle={()=>setExpanded(v=>!v)} onWorldSelect={world=>navigate(`/worlds/${world.worldId}`)}/>
 </LearnerLayout>
}
