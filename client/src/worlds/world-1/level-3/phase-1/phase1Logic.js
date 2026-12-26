export const CASTING_MISSIONS = [
  { id: 'widen_int_to_double', label: 'Whole number → double' },
  { id: 'decimal_to_float', label: 'Decimal → float' },
  { id: 'decimal_to_int', label: 'Decimal → int' },
  { id: 'truncation_not_rounding', label: 'New .5+ → int' },
]

export function convertNumber(input, target) {
  const text = input.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(text) || text.length > 16) throw new Error('Enter a number from 0 to 10 with at most two decimal places.')
  const value = Number(text)
  if (value < 0 || value > 10) throw new Error('Use a number between 0 and 10, including decimals.')
  if (!['int', 'float', 'double'].includes(target)) throw new Error('Choose FLOAT, DOUBLE or INT.')
  const sourceType = text.includes('.') ? 'double' : 'int'
  const normalized = text.replace(/^0+(?=\d)/, '')
  const result = target === 'int' ? Math.trunc(value) : target === 'float' ? Math.fround(value) : value
  // Java Float.toString uses a shortest round-trippable binary32 representation.
  let display = String(result)
  if (target === 'float') {
    for (let digits = 1; digits <= 9; digits++) {
      const candidate = Number(result.toPrecision(digits))
      if (Object.is(Math.fround(candidate), result)) { display = String(candidate); break }
    }
  }
  if (target !== 'int' && !display.includes('.') && !/[eE]/.test(display)) display += '.0'
  const fractionHundredths = Math.round((value - Math.trunc(value)) * 100)
  const fraction = fractionHundredths / 100
  const cast = sourceType === 'double' && target !== 'double' ? `(${target}) ` : ''
  return { input: normalized, value, sourceType, target, result, display, fraction, discarded: target === 'int' && fraction > 0 ? `.${String(fractionHundredths).padStart(2, '0').replace(/0$/, '')}` : '', java: `${target} converted = ${cast}${normalized};` }
}

// One tile per whole unit; fractional artwork is a bucketed teaching aid.
export function castingSequence(conversion) {
  const whole = Math.trunc(conversion.value)
  // Even .01 needs a tile for the discarded fraction to leave from.
  const tenth = conversion.fraction > 0 ? Math.max(1, Math.round(conversion.fraction * 10)) : 0
  const tileKeys = Array(whole).fill('tile')
  if (tenth) tileKeys.push(tenth <= 3 ? 'thirdTile' : 'twoThirdTile')
  // Compress the longer paths within the existing artwork for values up to 10.
  const spacing = Math.min(33, 297 / Math.max(1, tileKeys.length - 1))
  const path = tileKeys.map((texture, i) => ({ texture, x: 340 + i * spacing, y: 164 + i * spacing * 17 / 33 }))
  const center = tile => ({ x: tile.x + 33, y: tile.y + 12 })
  const branch = { x: 335, y: 160 }
  const steps = [
    { kind: 'input', duration: 500 },
    { kind: 'glow', point: { x: 206, y: 188 } },
    { kind: 'move', point: { x: 280, y: 151 }, duration: 850 },
    { kind: 'process', duration: 600 },
    { kind: 'glow', point: branch },
  ]
  const travel = Math.min(450, 2800 / Math.max(1, path.length))
  for (const tile of path) steps.push({ kind: 'move', point: center(tile), duration: travel }, { kind: 'tile', tile, duration: 100 })
  if (conversion.discarded) {
    const last = path.at(-1)
    const reject = { x: last.x + 46, y: last.y - 51 }
    steps.push(
      { kind: 'move', point: { x: reject.x + 18, y: reject.y + 25 }, duration: 450 },
      { kind: 'reject', point: reject, duration: 200 },
      { kind: 'discard', point: { x: reject.x + 17, y: reject.y + 16 }, duration: 450 },
    )
  } else steps.push({ kind: 'pause', duration: 450 })
  for (const tile of path.toReversed()) steps.push({ kind: 'return', point: center(tile), duration: 850 / Math.max(1, path.length) })
  steps.push(
    { kind: 'return', point: branch, duration: 200 },
    { kind: 'process', duration: 600 },
    { kind: 'glow', point: { x: 375, y: 112 } },
    { kind: 'move', point: { x: 410, y: 94 }, duration: 500 },
    { kind: 'move', point: { x: 442, y: 65 }, duration: 650 },
    { kind: 'output', duration: 300 },
    { kind: 'complete' },
  )
  return steps
}

// Called only once the corresponding conversion animation has finished.
export function creditConversion(credits, conversion) {
  const next = { ...credits }
  const { sourceType, target, fraction, value } = conversion
  if (!Object.hasOwn(next, 'widen_int_to_double') && sourceType === 'int' && target === 'double') next.widen_int_to_double = value
  else if (!Object.hasOwn(next, 'decimal_to_float') && sourceType === 'double' && target === 'float' && fraction > 0) next.decimal_to_float = value
  else if (!Object.hasOwn(next, 'decimal_to_int') && sourceType === 'double' && target === 'int' && fraction > 0) next.decimal_to_int = value
  else if (!Object.hasOwn(next, 'truncation_not_rounding') && sourceType === 'double' && target === 'int' && fraction >= .5 && next.decimal_to_int !== value) next.truncation_not_rounding = value
  return next
}
