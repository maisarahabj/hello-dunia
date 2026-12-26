import { useEffect, useMemo, useRef, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createLogicScene, LOGIC_ART, animalArt, carArt } from '../../../worlds/world-2/shared/LogicScene.js'
import { arrayAction, conditionalResult, javaCondition, loopPlan, switchResult } from '../../../../../shared/logicActivities.mjs'
import '../../../styles/logicActivities.css'

const canvasConfig = { width: 760, height: 650, transparent: true, backgroundColor: undefined, pixelArt: false, render: { pixelArt: false, antialias: true } }
const kindOf = id => ({ L5P1: 'boolean', L6P101: 'conditional', L6P102: 'switch', L7P1: 'loop', L8P1: 'array' })[id]
const number = input => /^\d+$/.test(input) ? Number(input) : NaN
const javaValues = values => values.map(value => value === null ? 'null' : JSON.stringify(value)).join(', ')
const template = (source, values) => String(source ?? '').replace(/\$\{(\w+)\}/g, (_, key) => values[key] ?? '')
const loopLabel = type => ({ for: 'FOR LOOP', while: 'WHILE LOOP', do_while: 'DO WHILE LOOP' })[type] ?? type

function ConfiguredLogicWorkspace({ activity, onEvidence, initialEvidence = [], completed = false }) {
  const config = activity.gameConfig
  const kind = kindOf(activity.activityId)
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => Phaser => createLogicScene(Phaser, bridge, activity.activityId, config), [bridge, activity.activityId, config])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [paused, setPaused] = useState(false)
  const busyRef = useRef(false)
  const callbackRef = useRef(onEvidence)
  useEffect(() => { callbackRef.current = onEvidence }, [onEvidence])
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('Choose an input to explore the Java behaviour.')
  const [evidence, setEvidence] = useState(initialEvidence)
  const initialValues = initialEvidence.filter(event => event.kind === 'array').at(-1)?.values
  const [values, setValues] = useState(() => initialValues ?? config.array?.initial_values ?? [])
  const valuesRef = useRef(values)
  const [selected, setSelected] = useState(null)
  const [branch, setBranch] = useState(null)
  const [check, setCheck] = useState(null)
  const [booleanValue, setBooleanValue] = useState(null)
  const [booleanOutput, setBooleanOutput] = useState(null)
  const [loopType, setLoopType] = useState(config.input?.loop_types?.[0] ?? 'for')
  const [start, setStart] = useState('0')
  const [target, setTarget] = useState('5')
  const [operator, setOperator] = useState(config.input?.comparison_operators?.[0] ?? '<')
  const [update, setUpdate] = useState(config.input?.updates?.[0] ?? '++')
  const [score, setScore] = useState({ goals: 0, attempts: 0 })
  const [findIndex, setFindIndex] = useState('0')
  const [replaceIndex, setReplaceIndex] = useState('0')
  const [replacement, setReplacement] = useState(null)
  const [arrayOutput, setArrayOutput] = useState(null)
  const [arrayCode, setArrayCode] = useState('String[] animals = new String[5];')
  useEffect(() => {
    const ready = () => { setReady(true); if (kind === 'array') bridge.dispatchEvent(new CustomEvent('command', { detail: { action: 'restore-array', values: valuesRef.current } })) }
    const fail = ({ detail }) => { setError(detail); busyRef.current = false; setBusy(false); setReady(false) }
    const condition = ({ detail }) => { setCheck(detail); if (kind === 'loop') setScore({ goals: detail.goals, attempts: detail.attempts }) }
    const finished = ({ detail }) => {
      busyRef.current = false; setBusy(false); setPaused(false)
      let event
      if (kind === 'boolean') { event = { kind, value: detail.value }; setBooleanOutput(detail.value); setFeedback(`${detail.value} is represented by ${detail.value ? '1' : '0'} on this board.`) }
      if (kind === 'conditional') { event = { kind, colour: detail.colour }; setFeedback(`${detail.result.output}. Only this branch executes; the others are skipped.`) }
      if (kind === 'switch') { event = { kind, value: detail.value }; setFeedback(detail.result.output) }
      if (kind === 'loop') {
        const { loopType, start, target, operator, update } = detail.plan
        event = { kind, loopType, start, target, operator, update }
        setScore({ goals: detail.plan.finalGoals, attempts: detail.plan.iterations })
        setFeedback(`Condition is false. The loop ended naturally after ${detail.plan.iterations} ${detail.plan.iterations === 1 ? 'attempt' : 'attempts'}.`)
      }
      if (kind === 'array') {
        event = detail.evidence; valuesRef.current = event.values; setValues(event.values); setReplacement(null)
        setFeedback(event.action === 'find' ? `animals[${event.index}] is ${event.value}. Finding an element leaves the array unchanged.` : `${event.action === 'fill' ? 'Stored' : 'Replaced with'} ${event.value} at index ${event.index}. Length is still ${event.values.length}.`)
      }
      if (event) { setEvidence(items => [...items, event]); callbackRef.current?.(event) }
    }
    bridge.addEventListener('ready', ready); bridge.addEventListener('error', fail); bridge.addEventListener('condition', condition); bridge.addEventListener('finished', finished)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('error', fail); bridge.removeEventListener('condition', condition); bridge.removeEventListener('finished', finished) }
  }, [bridge, kind])
  function command(detail) {
    if (!ready || busyRef.current) return false
    setError(''); busyRef.current = true; setBusy(true); setCheck(null)
    bridge.dispatchEvent(new CustomEvent('command', { detail }))
    return true
  }
  function flick(value) {
    if (!ready || busyRef.current) return
    setBooleanValue(value); setBooleanOutput(null); setFeedback(`Following the ${value} route…`)
    command({ value })
  }
  function selectValue(value) {
    if (!ready || busyRef.current) return
    try {
      const result = kind === 'conditional' ? conditionalResult(value, config) : switchResult(value, config)
      setSelected(value); setBranch(result); setFeedback('Checking the configured branches…')
      command({ ...(kind === 'conditional' ? { colour: value } : { value }), result })
    } catch (error) { setError(error.message) }
  }
  function playLoop() {
    if (paused) { bridge.dispatchEvent(new CustomEvent('command', { detail: { action: 'resume' } })); setPaused(false); return }
    if (!ready || busyRef.current) return
    try {
      const plan = loopPlan({ kind: 'loop', loopType, start: number(start), target: number(target), operator, update }, config)
      setScore({ goals: plan.start, attempts: 0 })
      setFeedback(plan.loopType === 'do_while' ? 'The body runs before the first condition check.' : `First condition: ${plan.start} ${plan.operator} ${plan.target} is ${plan.initialCondition}.`)
      command({ plan })
    } catch (error) { setError(error.message) }
  }
  function stopLoop(reset = false) {
    bridge.dispatchEvent(new CustomEvent('command', { detail: { action: reset ? 'reset' : 'stop' } }))
    busyRef.current = false; setBusy(false); setPaused(false); setCheck(null); setError('')
    setScore({ goals: number(start), attempts: 0 })
    setFeedback(reset ? 'Run reset. Completed objectives are kept.' : 'Stopped. This run does not earn objective credit.')
  }
  function arrayInput(value) {
    if (!ready || busyRef.current) return
    try {
      const action = replacement === null ? 'fill' : 'replace'
      const result = arrayAction(valuesRef.current, action, replacement, value, config)
      setArrayCode(`animals[${result.index}] = ${JSON.stringify(value)};`)
      setFeedback('Moving the selected value to its indexed slot…')
      command({ before: valuesRef.current, evidence: result })
    } catch (error) { setError(error.message) }
  }
  function find() {
    if (!ready || busyRef.current) return
    try {
      const result = arrayAction(valuesRef.current, 'find', number(findIndex), undefined, config)
      setArrayCode(`System.out.println(animals[${result.index}]);`)
      command({ before: valuesRef.current, evidence: result })
    } catch (error) { setError(error.message) }
  }
  function replace() {
    if (!ready || busyRef.current) return
    try {
      const index = number(replaceIndex)
      arrayAction(valuesRef.current, 'find', index, undefined, config)
      setReplacement(index); setError(''); setFeedback(`Choose an animal to replace the value at index ${index}.`)
    } catch (error) { setError(error.message) }
  }
  const code = kind === 'conditional' ? template(config.tv?.code_template, { selectedColour: selected ?? '' })
    : kind === 'switch' ? template(config.tv?.code_template, { selectedValue: selected ?? '' })
      : kind === 'loop' ? template(config.tv?.dynamic_code_template_by_type?.[loopType], { start, target, op: operator, update })
        : kind === 'array' ? arrayOutput ?? arrayCode : `boolean state = ${booleanValue === null ? 'false' : booleanValue};`
  const visited = new Set(evidence.map(event => kind === 'boolean' ? String(event.value) : kind === 'conditional' ? conditionalResult(event.colour, config).branch : kind === 'switch' ? switchResult(event.value, config).branch : event.loopType))
  return <section className={`logic-workspace logic-${kind}`} aria-label={activity.title} aria-busy={busy}>
    <PhaserCanvas sceneFactory={sceneFactory} config={canvasConfig} label={`${activity.title} interactive environment`} />
    {!ready && !error && <p className="logic-loading" role="status">Loading the activity…</p>}
    {kind === 'boolean' && <>
      <div className="boolean-controls" role="group" aria-label="Choose a Boolean switch position">
        <button disabled={!ready || busy} onClick={() => flick(false)} aria-pressed={booleanValue === false}>FALSE</button>
        <button className="boolean-flick" disabled={!ready || busy} onClick={() => flick(booleanValue === null ? false : !booleanValue)}>Flick me!</button>
        <button disabled={!ready || busy} onClick={() => flick(true)} aria-pressed={booleanValue === true}>TRUE</button>
      </div>
      {booleanOutput !== null && <output className="boolean-output" aria-label={`Boolean board output ${booleanOutput ? 1 : 0}`}><img src={`/assets/worlds/world-2/level-5/phase-1/number_${booleanOutput ? 1 : 0}.svg`} alt={booleanOutput ? '1' : '0'} /></output>}
      <pre tabIndex={0} className="logic-java boolean-java"><code>{code}</code></pre>
      <p className="logic-explored">Explored: {visited.size ? [...visited].join(', ') : 'choose both switch positions'}</p>
    </>}
    {(kind === 'conditional' || kind === 'switch') && <>
      <div className="logic-selection" role="group" aria-label={kind === 'conditional' ? 'Select a car colour' : 'Select a switch value'}>
        {(kind === 'conditional' ? config.input.available_car_colours : config.input.available_values).map(value => <button key={value} disabled={!ready || busy} aria-label={`Select ${value}`} aria-pressed={selected === value} onClick={() => selectValue(value)}><img src={kind === 'conditional' ? carArt(value) : animalArt(value, 'left', true)} alt="" /><span>{value}</span></button>)}
      </div>
      <pre tabIndex={0} className="logic-java logic-tv" aria-label="Java code for the selected value"><code>{code}</code></pre>
      {branch && <div className="logic-branch-state" aria-live="polite">{kind === 'conditional' ? config.routing.evaluation_order.map((item, index) => <span className={check?.index === index ? 'current-check' : ''} key={item.lane}>{item.keyword} {item.colour ?? ''}: {index > (check?.index ?? -1) && busy ? 'pending' : branch.states[index]}</span>) : <span>{branch.matched ? `case ${JSON.stringify(selected)}` : 'default'}{busy ? ' · checking…' : ` · ${branch.output}`}</span>}</div>}
      <p className="logic-explored">Explored branches: {visited.size ? [...visited].join(', ') : 'none yet'}</p>
    </>}
    {kind === 'loop' && <>
      <pre tabIndex={0} className="logic-java loop-tv" aria-label="Java loop"><code>{code}</code></pre>
      <div className="loop-goals" aria-label="Goals">{score.goals}</div><div className="loop-attempts" aria-label="Attempts">{score.attempts}</div>
      <div className="loop-condition" aria-live="polite">{score.goals} {operator} {target}<br />{Number.isInteger(number(target)) && javaCondition(score.goals, operator, number(target)) ? 'true' : 'false'}</div>
      <div className="loop-controls">
        <div className="loop-toolbar"><div role="tablist" aria-label="Loop types">{config.input.loop_types.map(type => <button key={type} role="tab" aria-selected={loopType === type} disabled={busy} onClick={() => { setLoopType(type); setError('') }}>{loopLabel(type)}</button>)}</div>
          <div className="loop-playback" role="group" aria-label="Animation controls">
            <button disabled={!ready || busy && !paused} aria-label={paused ? 'Resume loop' : 'Play loop'} onClick={playLoop}><img src="/assets/worlds/world-2/level-7/phase-1/button_play.png" alt="" /></button>
            <button disabled={!busy || paused} aria-label="Pause loop" onClick={() => { bridge.dispatchEvent(new CustomEvent('command', { detail: { action: 'pause' } })); setPaused(true) }}><img src="/assets/worlds/world-2/level-7/phase-1/button_pause.png" alt="" /></button>
            <button disabled={!busy} aria-label="Stop loop" onClick={() => stopLoop()}><img src="/assets/worlds/world-2/level-7/phase-1/button_stop.png" alt="" /></button>
            <button disabled={!ready} aria-label="Reset loop" onClick={() => stopLoop(true)}><img src="/assets/worlds/world-2/level-7/phase-1/button_repeat.png" alt="" /></button>
          </div>
        </div>
        <fieldset disabled={busy}><legend className="sr-only">Configure the loop</legend>
          <label>Where should the goal start?<span><b>start goal</b><input inputMode="numeric" value={start} onChange={event => setStart(event.target.value)} aria-label="Start goal" /></span></label>
          <label>When should the goal stop?<span><b>operator</b><select value={operator} onChange={event => setOperator(event.target.value)} aria-label="Loop comparison">{config.input.comparison_operators.map(op => <option key={op}>{op}</option>)}</select></span></label>
          <label>How many points to add/deduct<span><b>repeat goals</b><select value={update} onChange={event => setUpdate(event.target.value)} aria-label="Loop update">{config.input.updates.map(op => <option key={op} value={op}>{op} {op === '++' ? 'add 1' : 'subtract 1'}</option>)}</select></span></label>
          <label>Target<span><b>target</b><input inputMode="numeric" value={target} onChange={event => setTarget(event.target.value)} aria-label="Target goal" /></span></label>
        </fieldset>
      </div>
    </>}
    {kind === 'array' && <>
      <pre tabIndex={0} className="logic-java array-tv" aria-label="Java array output"><code>{code}</code></pre>
      <button className="array-view-output" disabled={!ready || busy} onClick={() => setArrayOutput(`String[] animals = { ${javaValues(values)} };\nSystem.out.println(java.util.Arrays.toString(animals));\n\n// Output:\n[${values.map(value => value ?? 'null').join(', ')}]`)}>{config.ui.view_output_label}</button>
      <div className="array-animal-choices" role="group" aria-label={replacement === null ? 'Select an animal to fill the next empty slot' : `Select replacement for index ${replacement}`}>
        {config.input.animals.map((value, index) => <button key={value} className={`array-choice array-choice-${value}`} style={{ '--animal-order': index }} disabled={!ready || busy} onClick={() => { setArrayOutput(null); arrayInput(value) }} aria-label={`Select ${value}`}><img src={animalArt(value)} alt="" /><span className="sr-only">{value}</span></button>)}
      </div>
      <div className="array-actions">
        <label>Enter index<input inputMode="numeric" aria-label="Index to find" value={findIndex} onChange={event => setFindIndex(event.target.value)} disabled={busy} /></label><button disabled={!ready || busy} onClick={() => { setArrayOutput(null); find() }}>{config.ui.find_label}</button>
        <label>Enter index<input inputMode="numeric" aria-label="Index to replace" value={replaceIndex} onChange={event => setReplaceIndex(event.target.value)} disabled={busy} /></label><button className="array-replace" disabled={!ready || busy} onClick={replace}>{config.ui.replace_label}</button>
        {replacement !== null && <button className="array-cancel" onClick={() => { setReplacement(null); setFeedback('Replacement cancelled. The array is unchanged.') }}>CANCEL REPLACE</button>}
      </div>
      <ol className="sr-only" start={0} aria-label="Current array values">{values.map((value, index) => <li key={index}>Index {index}: {value ?? 'null'}</li>)}</ol>
      <div className="array-objectives">{(config.ui.objective_labels ?? []).map((label, index) => { const earned = index === 0 ? values.length > 0 && values.every(Boolean) : index === 1 ? evidence.some(e => e.action === 'find') : evidence.some(e => e.action === 'replace' && e.value !== e.previousValue); return <span key={label}><img src={earned || completed ? '/assets/shared/icons/misc/green_dot.svg' : '/assets/shared/icons/misc/incomplete.svg'} alt={earned || completed ? 'Completed' : 'Incomplete'} />{label}</span> })}</div>
    </>}
    <div className="logic-feedback" aria-live="polite">{error ? <p role="alert">{error}</p> : <p>{feedback}</p>}</div>
  </section>
}

function configurationError(activity) {
  const config = activity?.gameConfig
  const kind = kindOf(activity?.activityId)
  if (!kind || !config || typeof config !== 'object') return 'The visual activity configuration is unavailable.'
  const input = config.input
  if (!input || typeof input !== 'object') return 'This activity is missing its input configuration.'
  if (kind === 'conditional' && (!Array.isArray(input.available_car_colours) || !Array.isArray(config.routing?.evaluation_order))) return 'This activity is missing its car routes.'
  if (kind === 'switch' && (!Array.isArray(input.available_values) || !Array.isArray(config.routing?.evaluation_order) || !config.routing?.default)) return 'This activity is missing its switch cases.'
  if (kind === 'loop' && (!Array.isArray(input.loop_types) || !Array.isArray(input.comparison_operators) || !Array.isArray(input.updates) || !input.start_goal || !input.target)) return 'This activity is missing its loop controls.'
  if (kind === 'array' && (!Number.isInteger(config.array?.capacity) || config.array.capacity !== 5 || !Array.isArray(config.array.initial_values) || config.array.initial_values.length !== config.array.capacity || !Array.isArray(input.animals))) return 'This activity is missing its five array slots or animal choices.'
  return null
}

export default function LogicWorkspace(props) {
  const error = configurationError(props.activity)
  if (error) return <section className="logic-workspace"><p role="alert">{error} Try refreshing the lesson.</p></section>
  return <ConfiguredLogicWorkspace key={props.activity.activityId} {...props} />
}

export { LOGIC_ART }
