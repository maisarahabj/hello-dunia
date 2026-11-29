import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { runJava } from '../../../services/executionService.js'
import { variablesStarterCode, validateGameState } from '../../../../../shared/variablesContract.mjs'
import { HEALTH_MISSIONS, healthMissionsComplete, validateHealthState } from '../../../../../shared/healthContract.mjs'

const JavaEditor = lazy(() => import('../../editor/JavaEditor.jsx'))
const fallbackCode = 'public class Main {\n    public static void main(String[] args) {\n        // Write your Java output statements here.\n        \n    }\n}\n'

export default function Phase2Workspace({ activity, completedMissions = [], onGameState, onValidation, onRunning }) {
  const variables = activity.activityId === 'L2P2'
  const health = activity.activityId === 'L3P2'
  const editor = useRef(null)
  const request = useRef(null)
  const locked = useRef(false)
  const [pending, setPending] = useState(false)
  const [editorReady, setEditorReady] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [edited, setEdited] = useState(false)
  useEffect(() => () => request.current?.abort(), [])
  async function run() {
    if (locked.current || !editor.current) return
    const source = editor.current.getValue()
    if (!source.trim()) { setError('Write a Java program before pressing RUN.'); return }
    if (new TextEncoder().encode(source).length > 16384) { setError('Your program is too large to run. Use fewer than 16 KB of Java code.'); return }
    locked.current = true
    const controller = new AbortController()
    request.current = controller
    setPending(true); setError(''); setEdited(false); setResult(null)
    onRunning?.(true)
    try {
      const result = await runJava(source, { activityId: activity.activityId, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]) })
      if (controller.signal.aborted) return
      setResult(result)
      // Completion is independent of applying a canvas state. Notify first so
      // a presentation failure cannot discard the backend's valid task result.
      if (result.status.id === 3 && !result.bridgeError) onValidation?.(result.activityValidation)
      if (variables && result.status.id === 3 && result.gameState && !result.bridgeError) {
        onGameState?.({ state: validateGameState(result.gameState), runId: crypto.randomUUID() })
      }
      if (health && result.status.id === 3 && result.gameState && !result.bridgeError) {
        onGameState?.({ state: validateHealthState(result.gameState), runId: crypto.randomUUID() })
      }
    }
    catch (error) { if (!controller.signal.aborted) setError(error.name === 'TimeoutError' ? 'The runner did not respond in time. Please try again shortly.' : error.message) }
    finally { locked.current = false; if (!controller.signal.aborted) { setPending(false); onRunning?.(false) } }
  }
  const failed = result && result.status.id !== 3
  return <section className="phase2-workspace" aria-label="Java workspace">
    <header className="editor-title">HD EDITOR</header>
    <Suspense fallback={<p className="editor-loading" role="status">Loading Java editor…</p>}>
      <JavaEditor initialCode={variables ? variablesStarterCode(activity.starterCode) : health ? `${activity.starterCode.trimEnd()}\n` : activity.starterCode || fallbackCode} controlledMain={variables || health} editorRef={editor} readOnly={pending} onReady={setEditorReady} onInvalid={setError} onChange={() => setEdited(true)} />
    </Suspense>
    {(!variables || pending || result || error) && <section className="java-results" aria-label="Java execution results" aria-busy={pending}>
      <header><h2>{failed || error ? 'PROBLEMS' : 'JAVA CONSOLE'}</h2><span role="status">{pending ? 'Compiling and running…' : error ? 'Run failed' : result ? result.status.description : 'Ready'}</span></header>
      {health && <div className="health-task-progress" aria-label="Required health conversions"><p aria-live="polite">Conversions completed: {completedMissions.length}/{HEALTH_MISSIONS.length}{healthMissionsComplete(completedMissions) ? ' · NEXT is ready.' : ''}</p><ul>{HEALTH_MISSIONS.map(mission => <li key={mission.id}>{completedMissions.includes(mission.id) ? '✓' : '○'} {mission.label}</li>)}</ul></div>}
      {edited && result && <p className="execution-note">Code changed since the last run.</p>}
      {error && <p className="execution-error" role="alert">{error}</p>}
      {!result && !error && <p className="execution-placeholder">{pending ? 'Waiting for your Java program…' : 'Press RUN to compile your Java code. Output and diagnostics will appear here.'}</p>}
      {result && <>
        {result.sourceDiagnostic && <p className="execution-error">Line {result.sourceDiagnostic.line}: {result.sourceDiagnostic.message}</p>}
        <div className="execution-stream"><h3>STANDARD OUTPUT</h3><pre aria-label="Standard output">{result.stdout ?? '(No standard output)'}</pre></div>
        {result.compile_output != null && <div className="execution-stream diagnostic"><h3>COMPILER OUTPUT</h3><pre>{result.compile_output}</pre></div>}
        {result.stderr != null && <div className="execution-stream diagnostic"><h3>STANDARD ERROR</h3><pre>{result.stderr}</pre></div>}
        {result.message && <p className="execution-note">{result.message}</p>}
        {result.bridgeError && <p className="execution-error">{result.bridgeError}</p>}
        {variables && result.activityValidation && <div className="execution-note">{result.activityValidation.passed ? <p>Task complete. NEXT is ready.</p> : <><p>Program ran successfully, but the task values do not all match yet. NEXT remains locked.</p><ul>{(result.activityValidation.checks ?? []).filter(check => !check.typeMatches || !check.valueMatches).map(check => <li key={check.name}>{check.name}: {!check.typeMatches ? `use type ${check.expectedType}` : `expected ${JSON.stringify(check.expectedValue)}, received ${JSON.stringify(check.actualValue)}`}</li>)}</ul></>}</div>}
        {activity.activityId === 'L1P2' && result.activityValidation && <p className="execution-note">{result.activityValidation.passed ? 'Task complete. NEXT is ready.' : 'Print Ready Player One, then Hello Dunia on the next line, with no extra output.'}</p>}
        {health && result.activityValidation && <p className="execution-note">{result.activityValidation.missionId ? 'Conversion verified. Complete all four listed conversions to enable NEXT.' : 'Health updated. Try the four conversions in Your Task.'}</p>}
        {variables && result.diagnosticLineOffset > 0 && failed && <p className="execution-note">Java diagnostic line numbers include {result.diagnosticLineOffset} harness lines before your code.</p>}
        {result.errorClassification?.certainty === 'uncertain' && <p className="execution-note">Java diagnostic: this status may indicate a compilation or runtime error. Read the original message above.</p>}
        {result.truncated?.length > 0 && <p className="execution-note">Output was shortened because it exceeded the display limit.</p>}
      </>}
    </section>}
    <footer className="editor-actions"><button disabled={pending || !editorReady} onClick={run}>{pending ? 'RUNNING…' : activity.gameConfig.editor?.run_button_label || 'RUN'}</button></footer>
  </section>
}
