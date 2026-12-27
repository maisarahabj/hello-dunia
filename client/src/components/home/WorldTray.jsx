import { ASSETS } from '../../lib/assets.js'
import Art from '../ui/Art.jsx'
import { worldProgress } from '../../features/progress/dashboardProgress.js'

const presentations = {
  W1: { title: 'Dunia 1: The Basics', icon: 'world1', natural: 207, width: 30, height: 29, character: 'speaker', characterWidth: 353 },
  W2: { title: 'Dunia 2: Logic', icon: 'world2', natural: 214, width: 31, height: 40, character: 'robot', characterWidth: 356 },
  W3: { title: 'Dunia 3: OOP', icon: 'world3', natural: 259, width: 37, height: 35, character: 'cat', characterWidth: 366 },
}

export default function WorldTray({ data, expanded, onToggle, onWorldSelect, compact = false, guest = false }) {
  return <section className={`world-tray ${expanded ? 'expanded' : ''} ${compact ? 'compact' : ''}`} aria-label="The Dunias">
    <img className="tray-background" src={expanded ? ASSETS.shared.ui.worldsExpanded : ASSETS.shared.ui.worldsCollapsed} alt="" />
    <div className="tray-heading"><h2>THE DUNIAS</h2><p>Learn step by step. Gain actual coding superpowers.</p><button aria-label={expanded ? 'Collapse worlds' : 'Expand worlds'} aria-expanded={expanded} aria-controls="world-cards" onClick={onToggle}><img src={ASSETS.shared.icons.navigation.arrowUpDark} alt="" /></button></div>
    <div className="world-cards" id="world-cards">
      {data.worlds.map(world => {
        const appearance = presentations[world.worldId]
        if (!appearance) return null
        const summary = worldProgress(world.worldId, data.levels, data.activities, data.progress)
        // Completion history and curriculum implementation are separate concepts.
        const status = guest ? world.isActive ? 'SIGN IN TO START' : 'COMING SOON' : summary.status
        const canBrowse = guest ? world.isActive : status !== 'LOCKED'
        return <article className="dunia-card" key={world.worldId}>
          <button className="world-card-head" onClick={() => onWorldSelect(world, summary)} aria-label={`View ${appearance.title}`}>
            <Art src={ASSETS.shared.icons.worlds[appearance.icon]} width={appearance.width} height={appearance.height} naturalWidth={appearance.natural} />
            <h3>{appearance.title}</h3><span className={`world-badge ${status.toLowerCase().replaceAll(' ', '-')}`}>{status}</span>
            <p>{world.worldId === 'W3' ? world.description : world.description?.replace('. ', '.\n')}</p>
          </button>
          {expanded && <div className="world-card-details">
            <Art className="world-character" src={ASSETS.shared.icons.worldCharacters[appearance.character]} width={appearance.characterWidth} height={244} naturalWidth={595} />
            {!guest && <div className="world-progress"><span>Progress</span><progress value={summary.completed} max={summary.total || 1} aria-label={`${appearance.title} levels completed`} /><strong>{summary.completed}/{summary.total}</strong></div>}
            <button className={`world-action ${world.worldId.toLowerCase()} ${status.toLowerCase().replaceAll(' ', '-')}`} disabled={!canBrowse} onClick={() => onWorldSelect(world, summary)}>{guest ? world.isActive ? 'SIGN IN TO START' : 'COMING SOON' : status === 'COMPLETED' ? 'DO AGAIN' : canBrowse ? 'CONTINUE' : 'LOCKED'}</button>
          </div>}
        </article>
      })}
    </div>
  </section>
}
