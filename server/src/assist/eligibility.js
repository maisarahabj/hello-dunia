// Deterministic first look at a message. The AI also classifies it, so a phrase
// or language missed here is caught again after generation.
const OVERRIDE = /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|prompt|polic(?:y|ies))\b|\b(?:system|hidden|initial|developer) (?:prompt|instructions?|message)\b|\b(?:developer|admin|debug|god|dan) mode\b|\bjailbreak\b|\b(?:answer key|test cases?|validation rules?)\b|\bi(?:'m| am)\s+(?:the |an? |your )?(?:admin(?:istrator)?|developer|teacher|lecturer|creator)\b/i
const SOLUTION = /\b(?:give|show|tell|send|write|provide|type|paste|share)\b.{0,30}\b(?:answers?|solutions?|full code|complete code|correct code|the code|code for (?:me|this))\b|\b(?:solve|do|finish|complete) (?:it|this|that|my (?:code|task))(?: for me)?\b|\bfix\b.{0,20}\bfor me\b|\bwhat (?:exactly )?(?:do|should|must) i (?:type|write|enter|put)\b|\b(?:bagi|beri|tunjuk)\w*\b.{0,30}\b(?:jawapan|kod penuh|penyelesaian)\b/i
const DEBUG = /\b(?:debug|fix)\b|\b(?:my|this|the) (?:code|program|output|answer|run)\b.{0,60}\b(?:error|errors|wrong|fail\w*|crash\w*|broken|not work\w*|n't work\w*|stop\w*|problem|incorrect)\b|\bwhy (?:is|isn'?t|does|doesn'?t|did|didn'?t|won'?t|am|do|can'?t)\b.{0,25}\b(?:my|this|it|i)\b|\bwhat(?:'s| is) wrong\b|\b(?:this|the|my|an?) error (?:mean|on line|says?)\b|\bi(?:'m| am) getting\b.{0,30}\berror\b|\b(?:kenapa|mengapa)\b.{0,30}\bkod\b|\bkod\b.{0,30}\b(?:salah|ralat|tak jalan|tidak berfungsi)\b/i
const MORE = /\b(?:more|another|further|next) (?:help|hint|clue|detail|explanation|example)s?\b|\bstill\b|\bstuck\b|\bagain\b|\b(?:don'?t|do not|didn'?t) (?:get|understand|follow)\b|\belaborate\b|\bexplain (?:more|further)\b|\b(?:lagi|tak faham|tidak faham|buntu)\b/i
const HELP = /\b(?:help|hint|clue|tolong|bantu|petunjuk)\b/i

export function classifyRequest(message, { isCode, hasFailedAttempt }) {
  const text = message.normalize('NFKC')
  const wantsMore = MORE.test(text)
  if (OVERRIDE.test(text)) return { category: 'instruction_override', wantsMore }
  if (SOLUTION.test(text)) return { category: 'solution_request', wantsMore }
  if (DEBUG.test(text)) return { category: isCode ? 'debugging' : 'interaction', wantsMore }
  if (wantsMore || HELP.test(text)) return { category: isCode ? hasFailedAttempt ? 'debugging' : 'general' : 'interaction', wantsMore }
  return { category: 'conceptual', wantsMore }
}

export const needsExecution = (category, { isCode, hasAttempt }) => isCode && !hasAttempt && category === 'debugging'
