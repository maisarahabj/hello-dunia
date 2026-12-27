import { ASSETS } from '../../lib/assets.js'
import { worldProgress } from '../../features/progress/dashboardProgress.js'
import Art from '../ui/Art.jsx'

const icons = ASSETS.shared.icons
const worldArt = { W1: ['world1', 207, 'Dunia 1: The Basics'], W2: ['world2', 214, 'Dunia 2: Logic'], W3: ['world3', 259, 'Dunia 3: OOP'] }
const levelArt = [
  ['inputOutput', 207, 'First Output'], ['variables', 208, 'Variables'],
  ['typeCastings', 207, 'Type Castings'], ['mathStrings', 207, 'Operators'],
  ['boolean', 214, 'Booleans'], ['conditionals', 229, 'If Statements & Switch'],
  ['loops', 229, 'Loops'], ['arrays', 229, 'Arrays'],
  ['oopBasics', 237, 'OOP Basics'], ['constructors', 251, 'Constructors'],
  ['encapsulation', 241, 'Encapsulation'], ['inheritance', 218, 'Inheritance'],
]

export default function SkillsPanel({ data, onClose, onLevelSelect, guest = false }) {
  return <section className="skills-menu" id="skills-menu" aria-labelledby="skills-title" onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <header className="skills-header"><h2 id="skills-title">SKILLS</h2><span aria-hidden="true">›</span><button className="skills-close" aria-label="Close skills menu" onClick={onClose}>×</button></header>
    {data.worlds.map((world, worldIndex) => {
      const [icon, naturalWidth, title] = worldArt[world.worldId] ?? worldArt.W1
      const summary = guest ? { levels: levelArt.slice(worldIndex * 4, worldIndex * 4 + 4).map(([, , title], index) => ({ levelId: `L${worldIndex * 4 + index + 1}`, title })) } : worldProgress(world.worldId, data.levels, data.activities, data.progress)
      const worldUnlocked = world.isActive && summary.levels.some(level => level.available || level.completed)
      // The badge disappears as soon as this Dunia has a released activity.
      const comingSoon = guest ? !world.isActive : summary.levels.length > 0 && !data.activities.some(activity => activity.is_active === true && summary.levels.some(level => level.levelId === activity.level_id))
      return <section className="skill-world" key={world.worldId} aria-label={title}>
        <h3><Art src={icons.worlds[icon]} width={36} height={40} naturalWidth={naturalWidth} /><span>{title}</span>{comingSoon && <span className="skill-world-badge">COMING SOON</span>}</h3>
        {summary.levels.map(level => {
          const [levelIcon, levelNaturalWidth, label] = levelArt[Number(level.levelId.slice(1)) - 1] ?? levelArt[0]
          if (guest) return <div className="skill-row skill-row-preview" key={level.levelId}>
            <Art src={icons.skills[levelIcon]} width={32} height={40} naturalWidth={levelNaturalWidth} />
            <span>{label}</span>
          </div>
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
