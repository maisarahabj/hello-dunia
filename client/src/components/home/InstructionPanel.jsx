import { ASSETS } from '../../lib/assets.js'
import Art from '../ui/Art.jsx'

const icons = ASSETS.shared.icons
const content = {
  instructions: [
    [icons.homepage.world1, 30, 29, 30, 'Unlock a World', 'Pick a Dunia below to start learning Java'],
    [icons.homepage.pointer, 25, 34, 25, 'Click to Explore', 'Interact with objects and areas in the sandbox'],
    [icons.homepage.activities, 28, 34, 28, 'Complete Both Phases', 'Phase 1 focuses on grasping Java fundamentals whereas Phase 2 is where you apply those concepts into practice'],
  ],
  guide: [
    [icons.homepage.activities, 28, 34, 28, 'Explore at your own pace', 'Phase 1: Click and interact with the elements\nPhase 2: Explore in the code editor to see how it behaves'],
    [icons.homepage.book, 43, 36, 43, 'Understand each lesson', 'Follow explanations and examples step by step'],
    [icons.homepage.code, 43, 32, 43, 'Visualise Java by building a game', 'Learn as you build a basic game. Each level guides you through different Java concepts'],
  ],
}

export default function InstructionPanel({ tab, onTabChange, preview = false, homepage = false }) {
  const guide = [
    [icons.homepage.activities, 28, 34, 28, 'Phase 1: Explore and Understand', 'Interact with visual elements to understand how Java concepts work before writing code.'],
    [icons.homepage.code, 43, 32, 43, 'Phase 2: Code and Apply', "Apply what you've learned by writing Java code and observing its effects in the game."],
    [icons.homepage.book, 43, 36, 43, 'Connect Concepts to Code', 'Learn as you build a basic game. Each level guides you through different Java concepts.'],
  ]
  return <section className="instruction-panel" aria-label="Getting started">
    <div className="panel-tabs" role="tablist" aria-label="Homepage help">
      <button id="instructions-tab" role="tab" aria-controls="home-instructions" aria-selected={tab === 'instructions'} tabIndex={tab === 'instructions' ? 0 : -1} onClick={() => onTabChange('instructions')} onKeyDown={e => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { onTabChange('guide'); document.getElementById('guide-tab').focus() } }}>{homepage ? 'GET STARTED' : 'INSTRUCTIONS'}</button>
      <button id="guide-tab" role="tab" aria-controls="home-instructions" aria-selected={tab === 'guide'} tabIndex={tab === 'guide' ? 0 : -1} onClick={() => onTabChange('guide')} onKeyDown={e => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { onTabChange('instructions'); document.getElementById('instructions-tab').focus() } }}>{homepage ? 'HOW IT WORKS' : preview ? 'HELLO DUNIA (HD)' : 'HOW TO USE HD'}</button>
    </div>
    <div id="home-instructions" className="instruction-body" role="tabpanel" aria-labelledby={tab === 'instructions' ? 'instructions-tab' : 'guide-tab'}>
      <p className="type-description-2">{tab === 'instructions' ? 'Follow these simple steps to get started:' : preview ? 'Two phases, one learning journey:' : 'Tips for your Java journey:'}</p>
      <div className={`instruction-items ${tab === 'guide' ? 'guide-items' : ''}`}>
        {(preview && tab === 'guide' ? guide : content[tab]).map(([src, width, height, naturalWidth, title, text]) => <article className="instruction-item" key={title}>
          <Art src={src} width={width} height={height} naturalWidth={naturalWidth} />
          <div><h2 className="type-heading-2">{title}</h2><p className="type-description">{text}</p></div>
        </article>)}
      </div>
    </div>
  </section>
}
