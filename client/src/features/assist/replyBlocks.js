// Turns an assistant reply into plain data. Nothing is ever treated as HTML.
export function replyBlocks(text) {
  return String(text ?? '').split(/(```[\s\S]*?(?:```|$))/).flatMap(part => {
    if (part.startsWith('```')) {
      const code = part.replace(/^```[\w-]*\n?/, '').replace(/```$/, '').trimEnd()
      return code.trim() ? [{ type: 'code', code }] : []
    }
    const blocks = []
    const lines = part.split('\n')
    for (let index = 0; index < lines.length; index++) {
      const text = lines[index].trim()
      if (text.includes('|') && isTableSeparator(lines[index + 1])) {
        const headers = tableCells(text)
        const rows = []
        index += 2
        while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
          const cells = tableCells(lines[index])
          rows.push(headers.map((_, column) => cells[column] ?? []))
          index++
        }
        index--
        blocks.push({ type: 'table', headers, rows })
        continue
      }
      if (!text) { blocks.push(null); continue }
      const heading = text.match(/^(?:#{1,6}\s+(.+?)\s*#*|\*\*([^*]+)\*\*:?|__([^_]+)__:?)$/)
      const bullet = text.match(/^([-*]|\d+[.)])\s+(.+)$/)
      const previous = blocks.at(-1)
      if (heading) blocks.push({ type: 'heading', parts: inlineParts(heading[1] ?? heading[2] ?? heading[3]) })
      else if (bullet) {
        const ordered = /^\d/.test(bullet[1])
        if (previous?.type === 'list' && previous.ordered === ordered) previous.items.push(inlineParts(bullet[2]))
        else blocks.push({ type: 'list', ordered, items: [inlineParts(bullet[2])] })
      } else if (previous?.type === 'text') previous.parts.push({ type: 'plain', text: '\n' }, ...inlineParts(text))
      else blocks.push({ type: 'text', parts: inlineParts(text) })
    }
    return blocks.filter(Boolean)
  })
}

function inlineParts(text) {
  // A small allowlist: Markdown never becomes HTML, links or executable UI.
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|(?<!\*)\*[^*\n]+\*(?!\*))/).filter(Boolean).map(part =>
    part.length > 2 && part.startsWith('`') && part.endsWith('`') ? { type: 'code', text: part.slice(1, -1) }
      : part.length > 4 && ((part.startsWith('**') && part.endsWith('**')) || (part.startsWith('__') && part.endsWith('__'))) ? { type: 'strong', text: part.slice(2, -2) }
        : part.length > 2 && part.startsWith('*') && part.endsWith('*') ? { type: 'emphasis', text: part.slice(1, -1) }
          : { type: 'plain', text: part })
}

function tableCells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(cell => inlineParts(cell.trim().replace(/\\\|/g, '|')))
}

function isTableSeparator(line) {
  return typeof line === 'string' && line.includes('|') && line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').every(cell => /^:?-{3,}:?$/.test(cell.trim()))
}

// Keep each heading and its explanation together in one Learn-style container.
export function replySections(text) {
  const sections = []
  for (const block of replyBlocks(text)) {
    if (block.type === 'heading' || !sections.length) sections.push({ title: block.type === 'heading' ? block.parts : null, blocks: block.type === 'heading' ? [] : [block] })
    else sections.at(-1).blocks.push(block)
  }
  return sections
}
