import { taskBlocks } from '../../../../shared/taskContent.mjs'
const text = value => typeof value === 'string'
const cell = value => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null

export function validContentBlock(block) {
  if (!block || typeof block !== 'object' || Array.isArray(block)) return false
  switch (block.type) {
    case 'step':
    case 'keyboard_guide': return taskBlocks([block]).length > 0
    case 'heading':
    case 'paragraph': return text(block.text)
    case 'datatype': return text(block.label) && text(block.description)
    case 'code': return text(block.code)
    case 'example': return text(block.code) && cell(block.result) && block.result !== undefined
    case 'divider': return true
    case 'table': return Array.isArray(block.headers) && block.headers.every(cell) && Array.isArray(block.rows) && block.rows.every(row => Array.isArray(row) && row.every(cell))
    case 'callout': return text(block.text) && (block.title === undefined || text(block.title))
    default: return false
  }
}

// Keep plain-text fallback intact; malformed or unknown array blocks are skipped.
export function normalizeContent(value, paragraphSeparator = /\n\s*\n/) {
  if (typeof value === 'string') {
    if (!value.trim()) return []
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.filter(validContentBlock)
    } catch { /* Legacy text is valid lesson content. */ }
    return value.replace(/\\r\\n|\\n|\\r/g, '\n').replace(/\r\n?/g, '\n')
      .split(paragraphSeparator).filter(Boolean).map(text => ({ type: 'paragraph', text }))
  }
  return Array.isArray(value) ? value.filter(validContentBlock) : []
}
