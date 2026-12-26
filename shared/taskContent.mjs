const text = value => typeof value === 'string'
const scalar = value => value === null || ['string', 'number', 'boolean'].includes(typeof value)
export function taskBlocks(value, depth = 0) {
  if (depth > 16) return []
  if (text(value)) { try { value = JSON.parse(value) } catch { return [] } }
  if (!Array.isArray(value)) return []
  return value.flatMap((block, index) => {
    if (!block || typeof block !== 'object' || Array.isArray(block)) return []
    switch (block.type) {
      case 'step': {
        const content = taskBlocks(block.content, depth + 1)
        if (!content.length && !(text(block.title) && block.title.trim())) return []
        const number = Number.isInteger(block.number) && block.number > 0 ? block.number : index + 1
        const strip = value => value.replace(new RegExp(`^\\s*${number}[.)]\\s+`), '')
        const first = content[0]
        return [{ ...block, number, title: text(block.title) ? strip(block.title) : undefined, content: first?.type === 'paragraph' ? [{ ...first, text: strip(first.text) }, ...content.slice(1)] : content }]
      }
      case 'heading': case 'paragraph': return text(block.text) && block.text.trim() ? [block] : []
      case 'code': return text(block.code) && block.code.trim() ? [block] : []
      case 'callout': return text(block.text) && (block.title === undefined || text(block.title)) ? [block] : []
      case 'table': return Array.isArray(block.headers) && block.headers.every(scalar) && Array.isArray(block.rows) && block.rows.every(row => Array.isArray(row) && row.every(scalar)) ? [block] : []
      case 'keyboard_guide': {
        const keys = Array.isArray(block.keys) ? block.keys.filter(key => key && text(key.key) && text(key.label) && (key.enabled === undefined || typeof key.enabled === 'boolean')) : []
        return keys.length ? [{ ...block, title: text(block.title) ? block.title : undefined, keys }] : []
      }
      default: return []
    }
  })
}
export function taskPlainText(value) {
  return taskBlocks(value).map(block => block.type === 'step' ? [block.title, taskPlainText(block.content)].filter(Boolean).join('\n') : block.type === 'code' ? block.code : block.type === 'table' ? [block.headers, ...block.rows].map(row => row.join(' | ')).join('\n') : block.type === 'keyboard_guide' ? block.keys.map(key => `${key.key}: ${key.label}${key.enabled === false ? ' (disabled)' : ''}`).join('\n') : [block.title, block.text].filter(Boolean).join('\n')).join('\n\n')
}
export function taskContext(activity) {
  return {
    steps: taskPlainText(activity.task_steps_json) || (typeof activity.task_steps === 'string' ? activity.task_steps : ''),
    description: taskPlainText(activity.task_desc_json) || (typeof activity.task_desc === 'string' ? activity.task_desc : ''),
  }
}
// Imported data sometimes stores line separators as literal escape sequences.
// Unescape outside quoted Java strings, preserving e.g. println("line\\nline").
export function displayCode(value, language = 'java') {
  if (typeof value !== 'string') return ''
  let code = value.replace(/\r\n?/g, '\n')
  if (language === 'text') return code.replace(/\\r\\n|\\n|\\r/g, '\n')
  if (!code.includes('"') || !/(^|[^\\])"/.test(code)) code = code.replace(/\\"/g, '"')
  let quoted = null, output = ''
  for (let i = 0; i < code.length; i++) {
    const c = code[i]
    if (quoted) { output += c; if (c === '\\' && i + 1 < code.length) output += code[++i]; else if (c === quoted) quoted = null }
    else if (c === '"' || c === "'") { quoted = c; output += c }
    else if (c === '\\' && ['n', 'r'].includes(code[i + 1])) { output += '\n'; i++; if (code.slice(i, i + 3) === 'r\\n') i += 2 }
    else output += c
  }
  return output
}
