import { useCallback, useState } from 'react'
import Phase2Workspace from './Phase2Workspace.jsx'
import { ASSETS } from '../../../lib/assets.js'

export default function OutputWorkspace({ activity, onExecution }) {
  const [lines, setLines] = useState([])
  const update = useCallback(result => {
    setLines(result?.status?.id === 3 ? (result.stdout || '').replace(/\r\n?/g, '\n').split('\n').filter(line => line.trim()).slice(-2) : [])
    onExecution?.(result)
  }, [onExecution])
  return <>
    <Phase2Workspace activity={{ ...activity, starterCode: activity.starterCode.includes('\n') ? activity.starterCode : activity.starterCode.replace(/\\n/g, '\n') }} onExecution={update} />
    <section className="output-avatar" aria-label="Avatar output">
      <div className="output-character"><img className="output-tile" src={`${import.meta.env.BASE_URL}assets/worlds/world-1/level-1/phase-1/tile_bg.png`} alt="" /><img className="output-person" src={ASSETS.shared.characters.avatar.front} alt="Dunia" /></div>
      <div className="output-bubbles" role="log" aria-live="polite">{lines.map((line, index) => <p key={index}>{line}</p>)}</div>
    </section>
  </>
}
