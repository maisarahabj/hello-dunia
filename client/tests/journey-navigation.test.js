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

test('every Phase 1 activity on the shared page has a NEXT destination', async () => {
  const { readFile } = await import('node:fs/promises')
  const [app, page] = await Promise.all(['../src/app/App.jsx', '../src/pages/OperatorsPage.jsx'].map(path => readFile(new URL(path, import.meta.url), 'utf8')))
  const map = page.match(/const next = \{(.+)\}\[activityId\]/)[1]
  const routed = [...app.matchAll(/<OperatorsPage[^>]*activityId="(L\d+P\d+)"/g)].map(match => match[1])
  assert.ok(routed.includes('L8P1'))
  for (const id of routed) assert.match(map, new RegExp(`\\b${id}:`), `${id} needs a NEXT destination`)
  assert.match(map, /L8P1: 'L8P2'/)
})

test('finishing Level 8 Phase 2 leads to the routed Dunia 3 coming soon page', async () => {
  const { readFile } = await import('node:fs/promises')
  const [app, page] = await Promise.all(['../src/app/App.jsx', '../src/pages/Phase2PreviewPage.jsx'].map(path => readFile(new URL(path, import.meta.url), 'utf8')))
  assert.match(page, /itemDestination\?\.activity_id \?\? 'L9P1'/)
  assert.match(app, /'\/activities\/L9P1'\) return <ComingSoonPage/)
})

test('EXPAND TAB is offered on saved Phase 2 pages and every run brings the canvas back', async () => {
  const { readFile } = await import('node:fs/promises')
  const [panel, page] = await Promise.all(['../src/features/learning/components/ActivityPanel.jsx', '../src/pages/Phase2PreviewPage.jsx'].map(path => readFile(new URL(path, import.meta.url), 'utf8')))
  assert.match(panel, /onToggleExtended && <button[^]*?'RESET TAB' : 'EXPAND TAB'/)
  assert.match(page, /setRunning\(value\); if \(value\) setPanelExtended\(false\)/)
  assert.match(page, /onRunning=\{onRunning\}/)
})
