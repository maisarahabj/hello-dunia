import Art from '../../components/ui/Art.jsx'
import { ASSETS } from '../../lib/assets.js'
const earnedDate = value => value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : null

export default function JourneyAchievements({ achievements }) {
  return <div className="journey-achievements">{achievements.map(row => <article className={row.earned ? 'earned' : 'locked'} key={row.id}>
          <Art src={row.icon === 'trophy' ? ASSETS.shared.icons.navigation.achievements : ASSETS.shared.icons.skills[row.icon]} width={32} height={36} naturalWidth={row.icon === 'trophy' ? 260 : ['boolean', 'variables'].includes(row.icon) ? row.icon === 'variables' ? 208 : 214 : ['conditionals', 'arrays', 'loops'].includes(row.icon) ? 229 : 207} />
          <span className="journey-achievement-state">{row.earned ? 'EARNED' : 'LOCKED'}</span><h3>{row.name}</h3><p>{row.description}</p><small>{row.condition}</small>{row.earned && <small>{earnedDate(row.earnedAt) ? `Earned ${earnedDate(row.earnedAt)}` : 'Earned · date not recorded'}</small>}
        </article>)}</div>
}
