import { useEffect, useRef } from 'react'

const HEADINGS = { compilation: 'COMPILATION ERROR', runtime: 'RUNTIME ERROR', limit: 'EXECUTION LIMIT EXCEEDED' }

function javaText({ category, javaMessage, line }) {
  return category === 'compilation' ? `Main.java${line ? `:${line}` : ''}: ${javaMessage}` : javaMessage
}

function Problem({ problem, stale, onNavigate }) {
  const heading = `${HEADINGS[problem.category] ?? 'ERROR'}${problem.line ? ` // LINE ${problem.line}` : ''}`
  return <li className="problem">
    {problem.line
      ? <button className="problem-heading" disabled={stale} aria-label={`${heading}. ${problem.title}. Go to line ${problem.line}`} onClick={() => onNavigate(problem.line, problem.column)}>{heading}</button>
      : <p className="problem-heading">{heading}</p>}
    <div className="execution-stream problem-card">
      {problem.javaMessage && <section><h3>JAVA</h3><p className="problem-java">{javaText(problem)}</p></section>}
      <section><h3>WHAT IT MEANS</h3><p>{problem.message}</p></section>
      <section><h3>TRY THIS</h3><p>{problem.hint}</p></section>
    </div>
  </li>
}

function TaskFeedback({ result, completed, stale, onNavigate }) {
  const { task, validationOk, gameState } = result
  const exploring = completed && !validationOk && gameState
  const heading = validationOk ? task.partial ? 'STEP COMPLETE' : 'TASK COMPLETE' : exploring ? 'TASK ALREADY COMPLETE' : 'TASK NOT COMPLETED'
  return <div className="execution-stream task-feedback"><h3>{heading}</h3>
    {exploring ? <p>Your player was updated. Keep exploring.</p> : task.messages.map(item => <p key={item.message}>{item.line && <><button className="problem-heading" disabled={stale} onClick={() => onNavigate(item.line)}>LINE {item.line}</button>{' '}</>}{item.message}</p>)}
    {validationOk && completed && <p>NEXT is ready.</p>}
  </div>
}

// Shared Java console. Learner-facing diagnostics arrive ready from the server;
// raw compiler output is never sent to the browser.
export default function ExecutionResults({ pending, result, notice, edited, completed, onDismiss, onNavigate, children, outputPlaceholder = 'Your program did not print anything.' }) {
  const panel = useRef(null)
  useEffect(() => { if (panel.current) panel.current.scrollTop = 0 }, [result, notice])
  const problems = result?.diagnostics ?? []
  const unavailable = notice?.system || result?.outcome === 'system_error'
  const status = pending ? 'Compiling and running…' : unavailable ? 'Unavailable' : result?.outcome === 'success' ? 'Execution successful' : result || notice ? '' : 'Ready'
  const showOutput = result && !unavailable && (result.outcome === 'success' || result.stdout)
  return <section className="java-results" ref={panel} aria-label="Java execution results" aria-busy={pending}>
    <header>
      <h2>{problems.length ? <>PROBLEMS <span className="problem-count">{problems.length}</span></> : 'JAVA CONSOLE'}</h2>
      <span role="status">{problems.length ? <span className="sr-only">{problems.length} {problems.length === 1 ? 'problem' : 'problems'} found</span> : status}</span>
      {problems.length > 0 && <button className="problem-dismiss" aria-label="Close problems" onClick={onDismiss}>X</button>}
    </header>
    {edited && result && <p className="execution-note">Code changed since the last run.</p>}
    {unavailable && <p className="execution-note" role="alert">Execution unavailable. Please try again.</p>}
    {notice && !notice.system && <p className="execution-error" role="alert">{notice.text}</p>}
    {result?.progressError && <p className="execution-error" role="alert">Your code ran, but your progress was not saved. Press RUN to try again.</p>}
    {problems.length > 0 && <ol className="problem-list">{problems.map(problem => <Problem key={`${problem.errorCode}:${problem.line}:${problem.column}:${problem.message}`} problem={problem} stale={edited} onNavigate={onNavigate} />)}</ol>}
    {!problems.length && children}
    {!result && !notice && <p className="execution-placeholder">{pending ? 'Waiting for your Java program…' : 'Press RUN to run your Java code. Output and problems will appear here.'}</p>}
    {result?.task && !unavailable && <TaskFeedback result={result} completed={completed} stale={edited} onNavigate={onNavigate} />}
    {showOutput && <div className="execution-stream"><h3>OUTPUT</h3><pre aria-label="Program output">{result.stdout || (result.errorOutput ? '' : outputPlaceholder)}{result.errorOutput}</pre></div>}
    {result?.truncated?.includes('stdout') && <p className="execution-note">Your program printed more than can be shown here.</p>}
  </section>
}
