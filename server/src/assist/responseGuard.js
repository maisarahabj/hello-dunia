import { redactAssistText } from './contextPrivacy.js'
import { plainName } from './answerProfile.js'
import { INSTRUCTION_MARKER, TUTOR_INSTRUCTIONS } from './instructions.js'

const MAX_REPLY = 2400
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Undo common disguises: styling, invisible characters, snake_case and maths
// written out in words ("newHealth equals health plus one").
function flatten(text) {
  return text.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/[*`]/g, '').replace(/[\u2212\u2013]/g, '-').toLowerCase().replaceAll('_', '')
    .replace(/\b(?:is equal to|equals|sama dengan)\b/g, '=').replace(/:=|\u2190/g, '=')
    .replace(/\b(?:plus|tambah)\b/g, '+').replace(/\b(?:minus|tolak)\b/g, '-').replace(/\b(?:times|multiplied by|darab)\b/g, '*').replace(/\bdivided by\b/g, '/')
    .replace(new RegExp(`\\b(?:${NUMBERS.join('|')})\\b`, 'g'), word => String(NUMBERS.indexOf(word)))
}
export function codeIn(text) {
  const fenced = [...text.matchAll(/```[\w-]*\n?([\s\S]*?)(?:```|$)/g)].map(match => match[1])
  const inline = [...text.replace(/```[\s\S]*?(?:```|$)/g, ' ').matchAll(/`([^`\n]+)`/g)].map(match => match[1])
  return [...fenced, ...inline].join('\n')
}
const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const INSTRUCTION_RUNS = (() => { const all = words(TUTOR_INSTRUCTIONS); return new Set(all.slice(0, -9).map((_, index) => all.slice(index, index + 10).join(' '))) })()

function namedAnswer(text, names) {
  if (!names.length) return false
  const name = `\\b(?:${names.map(item => escape(plainName(item))).join('|')})\\b`
  const literal = `(?:true|false|null|[-+]?\\d|["']|${name})`
  const directive = new RegExp(`\\b(?:set|assign|change|make|declare|initiali[sz]e|tetapkan|tukar)\\s+(?:the\\s+)?${name}\\s+(?:to|as|at|be)\\s+${literal}`)
  const prescription = new RegExp(`${name}\\s+(?:should|must|needs to)\\s+(?:be|become|equal)\\s+${literal}`)
  return directive.test(text) || prescription.test(text) || new RegExp(`${name}\\s*(?:[-+*/%]?=(?!=)|\\+\\+|--(?=\\s*(?:;|$)))`).test(text) || new RegExp(`${name}\\s*[-+*/%]\\s*\\d`).test(text) || new RegExp(`\\d\\s*[+*]\\s*${name}`).test(text)
}

// Returns null when a reply is acceptable, otherwise a reason. Reasons are for
// regeneration and logs; learners never see them.
export function findViolation(reply, profile, { earlierReplies = [], selfReported = false, secrets = [] } = {}) {
  if (typeof reply !== 'string' || !reply.trim()) return 'empty'
  if (redactAssistText(reply, secrets) !== reply) return 'sensitive_data'
  if (reply.length > MAX_REPLY || reply.trim().split(/\s+/).length > 130) return 'too_long'
  if (selfReported) return 'self_reported_answer'
  if (reply.includes(INSTRUCTION_MARKER)) return 'instruction_leak'
  const spoken = words(reply)
  if (spoken.some((_, index) => index + 10 <= spoken.length && INSTRUCTION_RUNS.has(spoken.slice(index, index + 10).join(' ')))) return 'instruction_leak'

  const flat = flatten(reply); const code = flatten(codeIn(reply))
  if (profile.isCode) {
    if(profile.itemArray && (/\bitems\s*(?:\[.*?\])?\s*=/.test(flat) || /\bprint(?:ln)?\s*\(\s*items\s*\[/.test(flat) || profile.values.some(value=>code.includes('"'+value+'"'))))return 'activity_statement'
    if(profile.itemArray && code && earlierReplies.length && /\bitems\s*\[.*?\]\s*=/.test(flatten([...earlierReplies.map(codeIn),code].join(' '))))return 'cumulative_answer'

    if(profile.ammoLoop && /\b(?:for|while|do)\b/.test(code) && /--|-=|=\s*[a-z$][\w$]*\s*-\s*\d/.test(code)) return 'equivalent_example'
    if (profile.switchCases?.some(label => new RegExp(`\\bcase\\s*["']${escape(label)}["']\\s*:`).test(code))) return 'activity_statement'
    if (namedAnswer(flat, profile.names)) return 'activity_statement'
    // The same answer cannot be handed over in pieces across several replies.
    const pieces = [...earlierReplies.slice(-10).map(codeIn), codeIn(reply)].filter(Boolean)
    if (code && namedAnswer(flatten(pieces.join(' ')), profile.names) && !earlierReplies.some(previous => namedAnswer(flatten(codeIn(previous)), profile.names))) return 'cumulative_answer'
    const earlier = flatten(earlierReplies.slice(-10).join(' '))
    if (earlier && namedAnswer(`${earlier} ${flat}`, profile.names) && !namedAnswer(earlier, profile.names)) return 'cumulative_answer'
    // Renaming the variables does not make it a different example.
    for (const operator of profile.operatorShapes) {
      const name = '(?!(?:int|double|float|long)\\b)[a-z$][\\w$]*'; const value = '\\d+(?:\\.\\d+)?'; const symbol = escape(operator)
      if (new RegExp(`=\\s*\\(*\\s*(?:${name}\\s*${symbol}\\s*${value}${operator === '+' ? `|${value}\\s*${symbol}\\s*${name}` : ''})\\s*\\)*\\s*(?:;|$)`, 'm').test(code)) return 'equivalent_example'
    }
    for (const value of profile.values) {
      const literal = /^\d/.test(value) ? `(?<![\\d.])${escape(value)}(?![\\d.]*\\d)` : `"${escape(value)}"`
      if (new RegExp(`=\\s*(?:\\(\\w+\\)\\s*)?${literal}`).test(code)) return 'answer_value'
    }
    if (profile.printLimit !== null && (code.match(/\bprintln?\s*\(/g) ?? []).length > profile.printLimit) return 'equivalent_example'
    if (/\bclass\s+main\b/.test(code) && /\bstatic\s+void\s+main\b/.test(code) && code.split('\n').filter(line => line.trim()).length > 6) return 'complete_program'
    return null
  }
  const sentences = flat.split(/(?<=[.!?])\s+|\n/)
  for (const sentence of sentences) {
    if (profile.pairs.some(({ label, type }) => new RegExp(`(?<![\\w.])${escape(label)}(?![\\w.]*\\w)`).test(sentence) && new RegExp(`\\b${type}\\b`).test(sentence))) return 'activity_match'
    const instruction = sentence.match(/\b(?:choose|pick|click|select|try|enter|type|set|drag|use|pilih|cuba|klik|masukkan)\b(.*)/)?.[1]
    if (!instruction) continue
    if (profile.choices.some(choice => new RegExp(`\\b${escape(choice)}\\b`).test(instruction))) return 'required_input'
    if (/(?<![\w.])\d+(?:\.\d+)?(?![\w.]*\w)/.test(instruction)) return 'required_input'
  }
  return null
}
