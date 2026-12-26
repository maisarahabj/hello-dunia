import { validateItemArrayState } from '../../../../../shared/itemArrayContract.mjs'
import { learnerStatements } from '../../../../../shared/javaPresentation.mjs'
import {validateAmmoState} from '../../../../../shared/ammoContract.mjs'
import { validateSwitchMovementState } from '../../../../../shared/switchMovementContract.mjs'
import { validateMovementState } from '../../../../../shared/movementContract.mjs'
import { lazy, Suspense, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { runJava } from '../../../services/executionService.js'
import { validateBooleanState } from '../../../../../shared/booleanContract.mjs'
import { validateGameState } from '../../../../../shared/variablesContract.mjs'
import { validateStatsState } from '../../../../../shared/arithmeticContract.mjs'
import { HEALTH_MISSIONS, validateHealthState } from '../../../../../shared/healthContract.mjs'
import ExecutionResults from './ExecutionResults.jsx'
import { shareEditor } from '../../assist/activitySnapshot.js'

const JavaEditor = lazy(() => import('../../editor/JavaEditor.jsx'))
const fallbackCode = 'public class Main {\n    public static void main(String[] args) {\n        // Write your Java output statements here.\n        \n    }\n}\n'

export default function Phase2Workspace({ activity, completedMissions = [], completed = false, onGameState, onValidation, onRunning, onExecution, stopRef, interactionFeedback, playbackOutput='', progressNotice, draftKey }) {
  const itemArray=activity.activityId==='L8P2'
  const ammo=activity.activityId==='L7P2'
  const variables = activity.activityId === 'L2P2'
  const health = activity.activityId === 'L3P2'
  const stats = activity.activityId === 'L4P2'
  const booleans = activity.activityId === 'L5P2'
  const switchMovement=activity.activityId==='L6P202'
  const movement = activity.activityId === 'L6P2'||switchMovement
  const initialSource=useMemo(()=>{
    if(itemArray&&draftKey){try{const saved=localStorage.getItem(draftKey);if(saved!==null)return saved}catch{ /* Storage may be unavailable. */ }}
    return activity.activityId.startsWith('L1P')?activity.starterCode||fallbackCode:learnerStatements(activity.starterCode)
  },[activity.activityId,activity.starterCode,draftKey,itemArray])
  const editor = useRef(null)
  const request = useRef(null)
  const locked = useRef(false)
  const [pending, setPending] = useState(false)
  const [editorReady, setEditorReady] = useState(false)
  const [result, setResult] = useState(null)
  const [notice, setNotice] = useState(null)
  const onInvalid = useCallback(text => setNotice(text ? { system: false, text } : null), [])
  const [edited, setEdited] = useState(false)
  useEffect(() => () => { request.current?.abort(); request.current = null }, [])
  useImperativeHandle(stopRef, () => ({ stop() {
    request.current?.abort(); request.current = null; locked.current = false
    setPending(false); onRunning?.(false)
  }, resetCode(){
    request.current?.abort();request.current=null;locked.current=false;setPending(false);onRunning?.(false);editor.current?.setValue(activity.activityId.startsWith('L1P') ? activity.starterCode : learnerStatements(activity.starterCode));if(!itemArray)onGameState?.(null);setResult(null)
  } }), [onRunning,activity.activityId,activity.starterCode,onGameState,itemArray])
  useEffect(() => shareEditor(() => editor.current?.getValue()), [])
  async function run() {
    if (locked.current || !editor.current) return
    const source = editor.current.getValue()
    if (!source.trim()) { setResult(null); onInvalid('Write your Java code before pressing RUN.'); return }
    if (new TextEncoder().encode(source).length > 16384) { setResult(null); onInvalid('Your program is too large to run. Use fewer than 16 KB of Java code.'); return }
    locked.current = true
    const controller = new AbortController()
    request.current = controller
    setPending(true); setNotice(null); setEdited(false); setResult(null)
    onExecution?.(null)
    if (stats||ammo) onGameState?.(null)
    onRunning?.(true)
    try {
      const result = await runJava(source, { activityId: activity.activityId, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]) })
      if (controller.signal.aborted || request.current !== controller) return
      setResult(result)
      onExecution?.(result)
      // Completion is independent of applying a canvas state. Notify first so
      // a presentation failure cannot discard the backend's valid task result.
      if (result.outcome === 'success') onValidation?.(result.activityValidation)
      const validate = itemArray ? validateItemArrayState : ammo ? validateAmmoState : switchMovement ? validateSwitchMovementState : movement ? validateMovementState : booleans ? validateBooleanState : variables ? validateGameState : stats ? validateStatsState : health ? validateHealthState : null
      if (validate && result.outcome === 'success' && result.gameState) onGameState?.({ state: validate(result.gameState), runId: crypto.randomUUID() })
    }
    catch (error) {
      if (controller.signal.aborted || request.current !== controller) return
      // Technical details help developers but are not the learner's mistake.
      console.warn('[execution]', error.code ?? error.name, error.message)
      setNotice({ system: error.learnerAction !== true, text: error.message })
    }
    finally { if (request.current === controller) { locked.current = false; setPending(false); onRunning?.(false) } }
  }
  function goTo(line, column) {
    const position = { lineNumber: line, column: column ?? 1 }
    editor.current?.setPosition(position)
    editor.current?.revealPositionInCenterIfOutsideViewport(position)
    editor.current?.focus()
  }
  // Results describe the code that ran, so an edit removes their markers.
  const markers = useMemo(() => edited || !result ? [] : [...(result.diagnostics ?? []), ...(result.task?.messages ?? []).map(item => ({ ...item, severity: 'warning' }))].filter(item => item.line), [edited, result])
  return <section className={`phase2-workspace${ammo ? ' ammo-workspace' : ''}`} aria-label="Java workspace">
    <header className="editor-title">HD EDITOR</header>
    <Suspense fallback={<p className="editor-loading" role="status">Loading Java editor…</p>}>
      <JavaEditor initialCode={initialSource} editorRef={editor} readOnly={pending} onReady={setEditorReady} diagnostics={markers} onInvalid={onInvalid} onChange={() => {setEdited(true);if(itemArray&&draftKey){try{localStorage.setItem(draftKey,editor.current.getValue())}catch{ /* Keep the editor usable without storage. */ }}if(ammo)onGameState?.(null)}} />
    </Suspense>
    {(!variables || pending || result || notice) && <ExecutionResults outputPlaceholder={ammo&&result?.gameState?.kind==='ammo'?'Fire in the focused canvas to reveal your Java output.':undefined} pending={pending} result={ammo&&result?.gameState?.kind==='ammo'?{...result,stdout:playbackOutput}:result} notice={notice} edited={edited} completed={completed} onDismiss={() => setResult(null)} onNavigate={goTo}>
      {(ammo||itemArray) && (progressNotice||result?.progressError) && <p className="execution-note" role="status">Progress could not be saved. Please run your program and try again.</p>}
      {interactionFeedback && <p className="execution-note" role="status">Executed cases — {interactionFeedback}</p>}
      {health && <div className="health-task-progress" aria-label="Required health conversions"><p aria-live="polite">Conversions completed: {completedMissions.length}/{HEALTH_MISSIONS.length}{completed ? ' · NEXT is ready.' : ''}</p><ul>{HEALTH_MISSIONS.map(mission => <li key={mission.id}>{completedMissions.includes(mission.id) ? '✓' : '○'} {mission.label}</li>)}</ul></div>}
    </ExecutionResults>}
    <footer className="editor-actions">{(ammo||itemArray)&&<button className="ammo-reset-code" disabled={pending||!editorReady} onClick={()=>stopRef.current?.resetCode()}>RESET CODE</button>}<button disabled={pending || !editorReady} onClick={run}>{pending ? 'RUNNING…' : activity.gameConfig.editor?.run_button_label || 'RUN'}</button></footer>
  </section>
}
