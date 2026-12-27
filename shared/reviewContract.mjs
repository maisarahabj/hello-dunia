export const REVIEW_TYPES = ['text', 'paragraph', 'choice', 'checkbox', 'dropdown', 'scale']
export function questionError(item, value) {
  const empty = value == null || value === '' || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length)
  if (empty) return item.required ? 'Please answer this question.' : ''
  if (item.type === 'text' || item.type === 'paragraph') return typeof value !== 'string' || value.length > 10000 ? 'Use text of up to 10,000 characters.' : ''
  if (item.type === 'scale') return !Number.isInteger(value) || value < item.lower || value > item.upper ? 'Choose a number on this scale.' : ''
  if (item.type === 'checkbox') return !Array.isArray(value) || new Set(value).size !== value.length || value.some(option => !item.options.includes(option)) ? 'Choose from the available options.' : ''
  if (item.type === 'choice' || item.type === 'dropdown') return typeof value !== 'string' || !item.options.includes(value) ? 'Choose one of the available options.' : ''
  return 'This question type is not supported.'
}
export function validateReview(form, answers, sectionId) {
  const errors = {}
  for (const section of form.sections) if (!sectionId || section.id === sectionId) for (const item of section.items) {
    if (item.type === 'heading') continue
    const error = questionError(item, answers[item.id])
    if (error) errors[item.id] = error
  }
  return errors
}
export function compatibleAnswers(form, answers = {}, previousTypes = {}) {
  const retained = {}
  for (const section of form.sections) for (const item of section.items) if (Object.hasOwn(answers, item.id) && (!previousTypes[item.id] || previousTypes[item.id] === item.type) && !questionError({ ...item, required: false }, answers[item.id])) retained[item.id] = answers[item.id]
  return retained
}
export function reviewTypes(form) { return Object.fromEntries(form.sections.flatMap(section => section.items.map(item => [item.id, item.type]))) }
