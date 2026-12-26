import { useEffect, useRef } from 'react'
import ContentRenderer from '../learning/components/ContentRenderer.jsx'
import { replyBlocks } from './replyBlocks.js'

const STATUS = {
  ready: 'AI TUTOR // GUIDES YOU, NEVER GIVES THE ANSWER',
  practice: 'PRACTICE MODE // SAMPLE REPLIES, NO AI',
  offline: 'AI OFFLINE // LESSON HINTS STILL WORK',
}

function Reply({ text }) {
  return replyBlocks(text).map((block, index) => block.type === 'code'
    ? <ContentRenderer key={index} content={[block]} />
    : <p key={index}>{block.parts.map((part, i) => part.type === 'code' ? <code key={i}>{part.text}</code> : part.type === 'strong' ? <b key={i}>{part.text}</b> : part.text)}</p>)
}

export default function DuniaAssist({ assist }) {
  const { messages, draft, setDraft, submit, retry, failure, mode, thinking } = assist
  const transcript = useRef(null)
  useEffect(() => { transcript.current.scrollTop = transcript.current.scrollHeight }, [messages, thinking, failure])
  return <div className="assist-content">
    <div className="assist-transcript" ref={transcript} role="log" aria-live="polite" aria-label="Dunia Assist conversation" tabIndex={0}>
      {mode && !messages.length && <div className="assist-message"><strong>DUNIA ASSIST</strong><p>Hi! Ask me about any Java idea, or about what happened in this activity. I will help you work it out yourself.</p></div>}
      {messages.map((message, index) => <div className={`assist-message assist-message-${message.role}`} key={index}>
        <strong>{message.role === 'learner' ? 'YOU' : 'DUNIA ASSIST'}</strong>
        {message.role === 'learner' ? <p>{message.text}</p> : <Reply text={message.text} />}
        {message.codeChanged && <p className="assist-note">Your code has changed since its last run. Press RUN for up-to-date help.</p>}
      </div>)}
      {thinking && <div className="assist-message"><strong>DUNIA ASSIST</strong><p className="assist-thinking">Thinking<span aria-hidden="true"> . . .</span></p></div>}
      {!mode && !failure && <p className="assist-note">Loading your conversation…</p>}
      {failure && <div className="assist-failure" role="alert"><p>{failure.text}</p><button type="button" disabled={thinking} onClick={retry}>RETRY</button></div>}
    </div>
    <form className="assist-form" onSubmit={event => { event.preventDefault(); submit() }}><input aria-label="Ask Dunia Assist" placeholder="Ask me . . ." maxLength={1000} autoComplete="off" value={draft} onChange={event => setDraft(event.target.value)} /><button disabled={!draft.trim() || thinking || !mode}>SEND</button></form>
    <p className="assist-status">● {STATUS[mode] ?? 'CONNECTING'}</p>
  </div>
}
