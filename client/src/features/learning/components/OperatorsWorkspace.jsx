import { shareInteraction } from '../../assist/activitySnapshot.js'
import { useEffect, useMemo, useState } from 'react'
import PhaserCanvas from '../../../game/PhaserCanvas.jsx'
import { createOperatorsScene } from '../../../worlds/world-1/level-4/phase-1/OperatorsScene.js'
import { evaluateArithmetic, evaluateComparison, evaluateLogical } from '../../../../../shared/operatorsContract.mjs'
import '../../../styles/loops.css'
import '../../../styles/operators.css'

const canvasConfig = { width: 1386, height: 1380, pixelArt: false, render: { pixelArt: false, antialias: true }, scale: { mode: 0, autoCenter: 0 }, transparent: true, backgroundColor: undefined }
const comparisonLabels = { '<':'less than', '>':'more than', '==':'equals to', '!=':'not equals to', '<=':'less than or equals to', '>=':'more than or equals to' }
const logicalLabels = { '&&':'AND', '||':'OR', '!':'NOT' }
const keypad = ['+','-','×','/','%','(',')','1','2','3','4','5','6','7','8','9','0','.']

export default function OperatorsWorkspace(props) {
  const config = props.activity?.gameConfig
  const field = props.activity?.activityId === 'L4P101' ? 'data_types' : 'operator_buttons'
  if (!config?.input || !Array.isArray(config.ui?.[field])) return <section className="operators-workspace" role="alert">This activity configuration is unavailable. Reload the lesson or contact your administrator.</section>
  return <OperatorsWorkspaceContent {...props} />
}

function OperatorsWorkspaceContent({ activity, onEvidence, initialEvidence = [] }) {
  const config = activity.gameConfig ?? {}
  const mode = activity.activityId === 'L4P101' ? 'arithmetic' : activity.activityId === 'L4P102' ? 'comparison' : 'logical'
  const [bridge] = useState(() => new EventTarget())
  const sceneFactory = useMemo(() => Phaser => createOperatorsScene(Phaser, bridge, mode), [bridge, mode])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [expression, setExpression] = useState('')
  const [dataType, setDataType] = useState('')
  const [result, setResult] = useState(null)
  const [typeOpen, setTypeOpen] = useState(false)
  const [stale, setStale] = useState(false)
  const [operator, setOperator] = useState(mode === 'logical' ? config.input?.initial_operator ?? '&&' : '')
  const [switches, setSwitches] = useState({ a: config.input?.initial_states?.A ?? false, b: config.input?.initial_states?.B ?? false })
  const [interacted, setInteracted] = useState(false)
  useEffect(() => shareInteraction(() => ({ mode, expression, dataType, operator, switches, output: result?.formatted ?? null, stale, feedback: error })), [mode, expression, dataType, operator, switches, result, stale, error])
  const [, setEvidence] = useState(initialEvidence)
  useEffect(() => {
    const ready = () => setReady(true)
    const fail = () => setError('An operator scene asset could not load. Refresh the page to retry.')
    bridge.addEventListener('ready', ready)
    bridge.addEventListener('asset-error', fail)
    return () => { bridge.removeEventListener('ready', ready); bridge.removeEventListener('asset-error', fail) }
  }, [bridge])
  useEffect(() => {
    if (ready && mode === 'logical') bridge.dispatchEvent(new CustomEvent('operator-state', { detail: { operator, ...switches, value: evaluateLogical(operator, switches.a, switches.b), interacted } }))
  }, [ready, bridge, mode, operator, switches, interacted])

  function record(event) {
    setEvidence(items => items.some(item => JSON.stringify(item) === JSON.stringify(event)) ? items : [...items, event])
    Promise.resolve(onEvidence?.(event)).catch(error => setError(error.message))
  }
  function logicalSelection(nextOperator, nextSwitches) {
    if (mode !== 'arithmetic' && !ready) return
    try {
      const value = evaluateLogical(nextOperator, nextSwitches.a, nextSwitches.b)
      setOperator(nextOperator); setSwitches(nextSwitches); setInteracted(true); setError('')
      setResult({ value, expression: nextOperator === '!' ? `!${nextSwitches.a}` : `${nextSwitches.a} ${nextOperator} ${nextSwitches.b}`, formatted: String(value) })
      record({ type: 'logical', operator: nextOperator, a: nextSwitches.a, ...(nextOperator === '!' ? {} : { b: nextSwitches.b }) })
    } catch (error) { setError(error.message) }
  }
  useEffect(() => {
    if (mode !== 'logical') return
    const toggleA = () => logicalSelection(operator, { ...switches, a: !switches.a })
    const toggleB = () => { if (operator !== '!') logicalSelection(operator, { ...switches, b: !switches.b }) }
    bridge.addEventListener('toggle-a', toggleA); bridge.addEventListener('toggle-b', toggleB)
    return () => { bridge.removeEventListener('toggle-a', toggleA); bridge.removeEventListener('toggle-b', toggleB) }
    // logicalSelection deliberately captures the latest controlled switch state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridge, mode, operator, switches, ready, onEvidence])

  function evaluate(event) {
    event.preventDefault()
    if (mode !== 'arithmetic' && !ready) return
    if (!dataType) { setError('Choose INT, FLOAT or DOUBLE first.'); setTypeOpen(true); return }
    try {
      const evaluation = evaluateArithmetic(expression, dataType)
      setResult(evaluation); setStale(false); setError('')
      bridge.dispatchEvent(new CustomEvent('operator-state', { detail: evaluation }))
      if (evaluation.finite) record({ type: 'arithmetic', expression, dataType })
    } catch (error) { setError(error.message); setStale(true) }
  }
  function compare(nextOperator) {
    if (mode !== 'arithmetic' && !ready) return
    try {
      const value = evaluateComparison(nextOperator, config.input?.left_value, config.input?.right_value)
      setOperator(nextOperator); setError('')
      setResult({ value, expression: `${config.input.left_value} ${nextOperator} ${config.input.right_value}`, formatted: String(value) })
      bridge.dispatchEvent(new CustomEvent('operator-state', { detail: { operator: nextOperator, value } }))
      record({ type:'comparison',operator:nextOperator })
    } catch (error) { setError(error.message) }
  }
  function editExpression(value) { setExpression(value); setStale(Boolean(result)); setError('') }
  return <section className={`operators-workspace operators-${mode}`} aria-label={activity.title} aria-busy={mode !== 'arithmetic' && !ready}>
    {mode !== 'arithmetic' && <PhaserCanvas sceneFactory={sceneFactory} config={canvasConfig} label={`${activity.title} visual environment`} />}
    {mode === 'arithmetic' && <>
      <output data-stale={stale || undefined} className="loop7-output arithmetic-output" aria-label="Arithmetic pseudocode" aria-live="polite">{result && <code>{[`${result.dataType} result = ${result.expression}`, `result = ${result.formatted}`].map((line,index)=><span className="loop7-code-line" key={index}>{line.split(/(\b(?:int|float|double)\b|\bresult\b|\d+(?:\.\d+)?|[+*/%=()-])/g).map((token,i)=><span key={i} className={/^(int|float|double)$/.test(token)?'loop7-keyword':token==='result'?'loop7-variable':/^\d/.test(token)?'loop7-number':/^[+*/%=()-]$/.test(token)?'loop7-operator':undefined}>{token}</span>)}</span>)}</code>}</output>
      <form className="arithmetic-form" onSubmit={evaluate}>
        <label htmlFor="arithmetic-expression">Enter a math equation</label>
        <div className="arithmetic-entry">
          <div className="arithmetic-type-picker"><button type="button" aria-label="Operand data type" aria-expanded={typeOpen} onClick={() => setTypeOpen(!typeOpen)}>{dataType ? dataType.toUpperCase() : 'DATA TYPE'}</button>{typeOpen && <div className="arithmetic-types">{['float','double','int'].filter(type => config.ui.data_types.includes(type)).map(type => <button type="button" className={`type-${type}`} key={type} aria-pressed={dataType === type} onClick={() => { setDataType(type); setTypeOpen(false); setStale(Boolean(result)); setError('') }}>{type.toUpperCase()}</button>)}</div>}</div>
          <input id="arithmetic-expression" onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); evaluate(event) } }} value={expression} onChange={event => editExpression(event.target.value)} maxLength={240} spellCheck={false} aria-invalid={Boolean(error)} aria-describedby="operator-feedback" />
          <button className="evaluate-button" disabled={!expression.trim()}>EVALUATE</button><button type="button" className="arithmetic-clear" onClick={() => { editExpression(''); setResult(null); setStale(false); bridge.dispatchEvent(new CustomEvent('operator-state', { detail: { operators: [] } })) }}>CLEAR</button>
        </div>
        <div className="arithmetic-keypad" aria-label="Expression keypad">{keypad.map(key => <button type="button" key={key} onClick={() => editExpression(`${expression}${key}`)}>{key}</button>)}</div>

      </form>
      {result && !result.finite && <p className="operator-nonfinite">Java floating-point arithmetic produced {result.formatted}. This result does not count towards the objectives.</p>}
    </>}
    {mode === 'comparison' && <>
      <div className="comparison-choices" role="group" aria-label="Pick a comparison"><h2>Pick a comparison</h2>{(config.ui?.operator_buttons ?? []).map(value => <button key={value} aria-pressed={operator === value} disabled={!ready} onClick={() => compare(value)}><span>{comparisonLabels[value] ?? value}</span><b>{value}</b></button>)}</div>
    </>}
    {mode === 'logical' && <>
      <div className="logical-choices" role="group" aria-label="Logical operator">{(config.ui?.operator_buttons ?? []).map(value => <button key={value} aria-pressed={operator === value} disabled={!ready} onClick={() => logicalSelection(value, switches)}><span>{logicalLabels[value] ?? value}</span><b>{value}</b></button>)}</div>
      <button className="logical-switch logical-switch-a" aria-label={`Switch A is ${switches.a}. Toggle switch A`} aria-pressed={switches.a} disabled={!ready} onClick={() => logicalSelection(operator, { ...switches,a:!switches.a })}>A: {String(switches.a)}</button>
      {operator !== '!' && <button className="logical-switch logical-switch-b" aria-label={`Switch B is ${switches.b}. Toggle switch B`} aria-pressed={switches.b} disabled={!ready} onClick={() => logicalSelection(operator, { ...switches,b:!switches.b })}>B: {String(switches.b)}</button>}
      <output className="logical-output" aria-live="polite">{result ? `${result.expression} → ${result.formatted}` : 'Choose an operator or toggle a switch.'}</output>
    </>}
    {error && <p className="operator-feedback" id="operator-feedback" role="alert">{error}</p>}
    <p className="sr-only" role="status">{ready || mode === 'arithmetic' ? 'Operator environment ready' : 'Loading operator environment…'}</p>
  </section>
}
