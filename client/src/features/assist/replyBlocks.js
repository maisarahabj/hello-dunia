// Turns an assistant reply into plain data. Nothing is ever treated as HTML.
export function replyBlocks(text) {
  return String(text ?? '').split(/(```[\s\S]*?(?:```|$))/).flatMap(part => {
    if (part.startsWith('```')) {
      const code = part.replace(/^```[\w-]*\n?/, '').replace(/```$/, '').trimEnd()
      return code.trim() ? [{ type: 'code', code }] : []
    }
    return part.split(/\n\s*\n/).map(item => item.trim()).filter(Boolean).map(item => ({ type: 'text', parts: inlineParts(item) }))
  })
}

function inlineParts(text) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).filter(Boolean).map(part =>
    part.length > 2 && part.startsWith('`') && part.endsWith('`') ? { type: 'code', text: part.slice(1, -1) }
      : part.length > 4 && part.startsWith('**') && part.endsWith('**') ? { type: 'strong', text: part.slice(2, -2) }
        : { type: 'plain', text: part })
}
