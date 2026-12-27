import { useEffect, useRef } from 'react'
import ContentRenderer from '../learning/components/ContentRenderer.jsx'
import { replySections } from './replyBlocks.js'

const STATUS = {
  ready: 'AI TUTOR // GUIDES YOU, NEVER GIVES THE ANSWER',
  practice: 'PRACTICE MODE // SAMPLE REPLIES, NO AI',
  offline: 'AI OFFLINE // LESSON HINTS STILL WORK',
}

function Inline({ parts }) {
  return parts.map((part, i) => part.type === 'code' ? <code key={i}>{part.text}</code> : part.type === 'strong' ? <b key={i}>{part.text}</b> : part.type === 'emphasis' ? <em key={i}>{part.text}</em> : part.text)
}

function ReplyBlock({ block }) {
  if (block.type === 'code') return <ContentRenderer content={[block]} />
  if (block.type === 'table') return <div className="lesson-table-wrap" role="region" aria-label="Explanation table" tabIndex={0}>
    <table className="lesson-table"><thead><tr>{block.headers.map((parts, i) => <th scope="col" key={i}><Inline parts={parts} /></th>)}</tr></thead>
      <tbody>{block.rows.map((row, i) => <tr key={i}>{row.map((parts, j) => <td key={j}><Inline parts={parts} /></td>)}</tr>)}</tbody></table>
  </div>
  if (block.type === 'list') {
    const List = block.ordered ? 'ol' : 'ul'
    return <List>{block.items.map((parts, i) => <li key={i}><Inline parts={parts} /></li>)}</List>
  }
  return <p><Inline parts={block.parts} /></p>
}

function Reply({ text }) {
  return <div className="assist-reply-sections">{replySections(text).map((section, index) =>
    <section className="lesson-callout assist-reply-card" key={index}>
      {section.title && <h2 className="assist-section-title"><Inline parts={section.title} /></h2>}
      {section.blocks.map((block, i) => <ReplyBlock block={block} key={i} />)}
    </section>
  )}</div>
}

export default function DuniaAssist({ assist }) {
  const { messages, draft, setDraft, submit, retry, failure, mode, thinking } = assist
  const transcript = useRef(null)
  useEffect(() => {
    const node = transcript.current
    if (!node) return
    const newest = node.lastElementChild
    // Reveal the start of a long explanation instead of skipping to its final line.
    node.scrollTop = newest && newest.offsetHeight > node.clientHeight
      ? node.scrollTop + newest.getBoundingClientRect().top - node.getBoundingClientRect().top
      : node.scrollHeight
  }, [messages, thinking, failure])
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
