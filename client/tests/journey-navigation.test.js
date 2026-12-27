import test from 'node:test'
import assert from 'node:assert/strict'
import { DIFFICULTIES, openJourneyAssist } from '../src/features/analytics/journeyNavigation.js'
import { learningRevision, notifyLearningChange } from '../src/features/analytics/analyticsEvents.js'
import { percentage } from '../src/features/analytics/format.js'

test('journey recommendations navigate with allowlisted context without requesting the AI', () => {
  const originalWindow = globalThis.window, originalPop = globalThis.PopStateEvent
  const paths = [], events = []
  globalThis.PopStateEvent = class { constructor(type) { this.type = type } }
  globalThis.window = { location: { pathname: '/my-progress' }, history: { pushState: (_state, _title, path) => paths.push(path) }, dispatchEvent: event => events.push(event.type), scrollTo() {} }
  try {
    openJourneyAssist('L2P2', 'types')
    assert.equal(paths[0], '/activities/L2P2?tab=assist&difficulty=types')
    openJourneyAssist('L2P2', 'constructor')
    assert.equal(paths[1], '/activities/L2P2?tab=assist&difficulty=explore')
    assert.deepEqual(events, ['popstate', 'popstate'])
    assert.ok(DIFFICULTIES.types.question.includes('data type'))
  } finally { globalThis.window = originalWindow; globalThis.PopStateEvent = originalPop }
})
test('execution/progress notifications invalidate the local analytics revision', () => {
  const previous = learningRevision()
  notifyLearningChange()
  assert.equal(learningRevision(), previous + 1)
})
test('zero denominators stay N/A while real zero rates stay zero', () => {
  assert.equal(percentage(null), 'N/A')
  assert.equal(percentage(0), '0%')
})
