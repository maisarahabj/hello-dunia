import { normalizeContent } from '../contentBlocks.js'

const datatypeClasses = { int: 'int', float: 'float', double: 'double', String: 'string', boolean: 'boolean' }

function CodeBlock({ code, language }) {
  const tokens = String(code ?? '').split(/("(?:[^"\\]|\\.)*"|\b(?:String|if|else|true|false|int|double|float|boolean|public|class|static|void)\b)/g)
  return <pre className="lesson-code" aria-label={`${typeof language === 'string' ? language : 'Java'} code example`}><code>{tokens.map((token, i) => token.startsWith('"') ? <span key={i} className="java-string">{token}</span> : /^(String|if|else|true|false|int|double|float|boolean|public|class|static|void)$/.test(token) ? <span key={i} className="java-keyword">{token}</span> : token)}</code></pre>
}

function ContentBlock({ block }) {
  switch (block.type) {
    case 'heading': return <h3 className="type-heading-2">{block.text}</h3>
    case 'paragraph': return <p>{block.text}</p>
    case 'datatype': return <p className="lesson-datatype"><strong className={`datatype-label datatype-${datatypeClasses[block.label] ?? 'default'}`}>{block.label}</strong><span>{block.description}</span></p>
    case 'code': return <CodeBlock code={block.code} language={block.language} />
    case 'example': return <div className="lesson-example"><CodeBlock code={block.code} language={block.language} /><p className="lesson-result"><strong>Result: </strong><code>{String(block.result ?? '')}</code></p></div>
    case 'divider': return <hr className="lesson-divider" />
    case 'table': return <div className="lesson-table-wrap" tabIndex={0} role="region" aria-label="Lesson table"><table className="lesson-table"><thead><tr>{block.headers.map((header, i) => <th scope="col" key={i}>{String(header ?? '')}</th>)}</tr></thead><tbody>{block.rows.map((row, i) => <tr key={i}>{row.map((value, j) => <td key={j}>{String(value ?? '')}</td>)}</tr>)}</tbody></table></div>
    case 'callout': return <aside className={`lesson-callout lesson-callout-${['info', 'warning', 'success'].includes(block.variant) ? block.variant : 'info'}`}>{block.title && <h3 className="type-heading-2">{block.title}</h3>}<p>{block.text}</p></aside>
    default: return null
  }
}

export default function ContentRenderer({ content, paragraphSeparator }) {
  return <div className="lesson-content">{normalizeContent(content, paragraphSeparator).map((block, index) => <ContentBlock key={index} block={block} />)}</div>
}
