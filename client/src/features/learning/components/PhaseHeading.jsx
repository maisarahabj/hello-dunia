export default function PhaseHeading({ phase, level }) {
  return <div className="phase-heading">
    <span className="phase-badge">PHASE {phase}</span>
    {level && <span className="phase-location">DUNIA {level.worldId.replace(/^W/, '')} / LVL {level.levelId.replace(/^L/, '')}</span>}
  </div>
}
