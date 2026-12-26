const count = text => text.split('\n').length

// Joins generated code around the learner's code and records exactly where the
// learner's lines landed, so no activity needs its own hardcoded line offset.
export function wrapSource(prefix, source, suffix) {
  const body = source.replace(/\r\n?/g, '\n')
  const start = count(prefix)
  return {
    sourceCode: prefix + body + suffix,
    sourceMap: { start, end: start + count(body) - 1, firstColumn: prefix.length - prefix.lastIndexOf('\n') - 1 },
  }
}

export const wholeSource = source => wrapSource('', source, '').sourceMap

// Returns null for generated code the learner cannot see. Never guesses.
export function mapLocation(map, line, column = null) {
  if (!map || !Number.isInteger(line) || line < map.start || line > map.end) return null
  const shift = line === map.start ? map.firstColumn : 0
  return { line: line - map.start + 1, column: Number.isInteger(column) && column > shift ? column - shift : null }
}
