import { COMPILATION_ERRORS, LIMIT_ERRORS, RUNTIME_ERRORS, lookUp } from './errorDictionary.js'
import { mapLocation } from './sourceMap.js'

const HEADER = /^(?:\S*[\\/])?[\w$-]+\.java:(\d+): (error|warning): (.*)$/
const MAX_SHOWN = 5
const oneLine = text => text.replace(/\s+/g, ' ').trim().slice(0, 200)

export const looksLikeCompilation = text => typeof text === 'string' && !/^Exception in thread /m.test(text) && text.split('\n').some(line => HEADER.exec(line)?.[2] === 'error') && /^(?:\d+ errors?|error: compilation failed)\s*$/m.test(text)

function blocks(text) {
  const found = []
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const header = line.match(HEADER)
    if (header) found.push({ line: Number(header[1]), severity: header[2], text: header[3].trim(), column: null, details: '' })
    else if (found.length) {
      const block = found.at(-1)
      if (block.column === null && /^\s*\^\s*$/.test(line)) block.column = line.indexOf('^') + 1
      else block.details += `${line}\n`
    }
  }
  return found
}

function locate(diagnostic, map, line, column) {
  const place = mapLocation(map, line, column)
  return { ...diagnostic, line: place?.line ?? null, column: place?.column ?? null }
}

export function compilationDiagnostics(text, map) {
  const all = blocks(text ?? '').filter(block => block.severity === 'error').map(block => {
    const { syntax, category: _category, ...entry } = lookUp(COMPILATION_ERRORS, block.text, block.details, mapLocation(map, block.line) !== null)
    return { syntax, item: locate({ category: 'compilation', severity: 'error', ...entry, javaMessage: `error: ${oneLine(block.text)}` }, map, block.line, block.column) }
  })
  const kept = []
  for (const { syntax, item } of all) {
    // One slip often makes Java complain again on the same line, or at the end
    // of the file. Later reports of that kind would only distract.
    if (syntax && kept.some(other => other.syntax && (other.item.line === item.line || item.line === null || item.errorCode === 'END_OF_FILE'))) continue
    if (kept.some(other => other.item.line === item.line && other.item.errorCode === item.errorCode && other.item.message === item.message)) continue
    kept.push({ syntax, item })
  }
  const items = kept.map(entry => entry.item).sort((a, b) => (a.line ?? Infinity) - (b.line ?? Infinity) || (a.column ?? 0) - (b.column ?? 0))
  if (items.length) return items.slice(0, MAX_SHOWN)
  const { errorCode, title, message, hint } = lookUp(COMPILATION_ERRORS, '')
  return [{ category: 'compilation', severity: 'error', errorCode, title, message, hint, javaMessage: null, line: null, column: null }]
}

export function runtimeDiagnostic(text, map) {
  const lines = (text ?? '').replace(/\r\n?/g, '\n').split('\n')
  // The last cause is the original problem; its first visible frame locates it.
  const starts = lines.flatMap((line, index) => /^(?:Exception in thread "[^"]*" |Caused by: )/.test(line) ? [index] : [])
  const start = starts.at(-1) ?? -1
  const thrown = start < 0 ? '' : lines[start].replace(/^(?:Exception in thread "[^"]*" |Caused by: )/, '').replace(/^(?:[\w$]+\.)+(?=[\w$]+(?::|$))/, '')
  const launcher = start < 0 ? lines.join('\n').match(/(?:no main|main method)[^\n]*/i)?.[0] ?? '' : ''
  let place = null
  for (const line of start < 0 ? [] : lines.slice(start + 1)) {
    const frame = line.match(/^\s+at .*\((?:[\w$-]+)\.java:(\d+)\)/)
    place = frame && mapLocation(map, Number(frame[1]))
    if (place) break
  }
  const { syntax: _syntax, category, ...entry } = lookUp(RUNTIME_ERRORS, thrown || launcher || '?', '', place !== null)
  return { category: category ?? 'runtime', severity: 'error', ...entry, javaMessage: thrown ? oneLine(thrown) : null, line: place?.line ?? null, column: null }
}

export function limitDiagnostic(kind) {
  const { code, ...text } = LIMIT_ERRORS[kind]
  return { category: 'limit', severity: 'error', errorCode: code, ...text, javaMessage: null, line: null, column: null }
}
