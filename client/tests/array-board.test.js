import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ANIMAL_SPOTS, SLOT_PADS, routeToSlot } from '../src/worlds/world-2/level-8/phase-1/arrayBoard.js'

const { game_config: config } = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url))).find(row => row.activity_id === 'L8P1')
const source = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('L8 board has one pad per slot and a finite route from every animal to every pad', () => {
  assert.equal(SLOT_PADS.length, config.array.capacity)
  assert.deepEqual(Object.keys(ANIMAL_SPOTS), config.input.animals)
  for (const animal of config.input.animals) SLOT_PADS.forEach((pad, index) => {
    const route = routeToSlot(animal, index)
    assert.ok(route.flat().every(Number.isFinite))
    assert.deepEqual(route.at(-1), pad)
  })
})
test('L8P1 is reachable from its route, the levels page, sidebar and L7 NEXT', () => {
  assert.match(source('../src/app/App.jsx'), /'\/activities\/L8P1'/)
  assert.match(source('../src/pages/WorldLevelsPage.jsx'), /'L8P1'/)
  assert.match(source('../src/components/layout/LearnerLayout.jsx'), /'L7', 'L8'\]\.includes\(level\.levelId\) \? `\/activities\//)
  assert.match(source('../src/pages/Phase2PreviewPage.jsx'), /L7P2: '\/activities\/L8P1'/)
  assert.match(source('../src/pages/OperatorsPage.jsx'), /L7P1:.*L7P2/)
})
