import { ASSETS } from '../../lib/assets.js'
import { worldProgress } from '../../features/progress/dashboardProgress.js'
import Art from '../ui/Art.jsx'

const icons = ASSETS.shared.icons
const worldArt = { W1: ['world1', 207, 'Dunia 1: The Basics'], W2: ['world2', 214, 'Dunia 2: Logic'], W3: ['world3', 259, 'Dunia 3: OOP'] }
const levelArt = [
  ['inputOutput', 207, 'Intro & Output'], ['variables', 208, 'Variables'],
  ['typeCastings', 207, 'Type Castings'], ['mathStrings', 207, 'Math & Strings'],
  ['boolean', 214, 'Booleans'], ['conditionals', 229, 'If Statements & Switch'],
  ['loops', 229, 'Loops'], ['arrays', 229, 'Arrays'],
  ['oopBasics', 237, 'OOP Basics'], ['constructors', 251, 'Constructors'],
  ['encapsulation', 241, 'Encapsulation'], ['inheritance', 218, 'Inheritance'],
]

export default function SkillsPanel({ data, onClose, onLevelSelect }) {
  return <section className="skills-menu" id="skills-menu" aria-labelledby="skills-title">
    <header className="skills-header"><h2 id="skills-title">SKILLS</h2><span aria-hidden="true">›</span><button className="skills-close" aria-label="Close skills menu" onClick={onClose}>×</button></header>
    {data.worlds.map(world => {
      const [icon, naturalWidth, title] = worldArt[world.worldId] ?? worldArt.W1
      const summary = worldProgress(world.worldId, data.levels, data.activities, data.progress)
      const worldUnlocked = world.isActive && summary.levels.some(level => level.available || level.completed)
      return <section className="skill-world" key={world.worldId} aria-label={title}>
        <h3><Art src={icons.worlds[icon]} width={36} height={40} naturalWidth={naturalWidth} /><span>{title}</span></h3>
        {summary.levels.map(level => {
          const [levelIcon, levelNaturalWidth, label] = levelArt[Number(level.levelId.slice(1)) - 1] ?? levelArt[0]
          const status = level.completed ? 'completed' : worldUnlocked ? 'incomplete' : 'locked'
          const statusWidth = status === 'locked' ? 17 : 22
          const statusNaturalWidth = status === 'completed' ? 604 : status === 'incomplete' ? 545 : 17
          return <button className="skill-row" key={level.levelId} disabled={!world.isActive || !level.available} onClick={() => onLevelSelect(level)}>
            <Art src={icons.skills[levelIcon]} width={32} height={40} naturalWidth={levelNaturalWidth} />
            <span>{label}</span>
            <Art className="skill-status" src={icons.progress[status]} width={statusWidth} height={22} naturalWidth={statusNaturalWidth} alt={status === 'completed' ? 'Completed' : status === 'locked' ? 'Locked world' : 'Incomplete'} />
          </button>
        })}
      </section>
    })}
  </section>
}
