import test from 'node:test'
import assert from 'node:assert/strict'
import { mainBodyFromSource } from '../../shared/variablesContract.mjs'
import { HEALTH_MISSIONS, healthMissionsComplete, recordHealthMission } from '../../shared/healthContract.mjs'

test('pasted health programs accept missing final newlines, different indentation and rich-text indentation', () => {
  for (const [from, value, to, cast] of [['double', '60.5', 'int', '(int) '], ['double', '60.9', 'int', '(int) '], ['double', '45.5', 'float', '(float) '], ['int', '75', 'double', '']]) {
    const body = `        ${from} calculatedHealth = ${value};\n        ${to} health = ${cast}calculatedHealth;\n        System.out.println("originalHealth=" + calculatedHealth);\n        System.out.println("health=" + health);\n`
    const source = `public class Main {\n    public static void main(String[] args) {\n${body}    }\n}`
    assert.equal(mainBodyFromSource(source), body)
    assert.equal(mainBodyFromSource(source.replaceAll('\n', '\r\n')), body)
    assert.equal(mainBodyFromSource(source.replace(/^ +/gm, indent => '\u00a0'.repeat(indent.length))), body)
    assert.match(mainBodyFromSource(source.replaceAll('    ', '\t')), new RegExp(`${to} health`))
  }
  assert.throws(() => mainBodyFromSource('public class Other { public static void main(String[] args) {} }'))
})

test('four distinct verified conversions enable Next; repeated or failed runs cannot substitute', () => {
  let missions = []
  assert.equal(healthMissionsComplete(missions), false)
  for (const [index, mission] of HEALTH_MISSIONS.entries()) {
    missions = recordHealthMission(missions, { passed: true, missionId: mission.id })
    assert.equal(missions.length, index + 1)
    assert.equal(healthMissionsComplete(missions), index === 3)
    assert.deepEqual(recordHealthMission(missions, { passed: true, missionId: mission.id }), missions)
  }
  assert.deepEqual(recordHealthMission(missions, null), missions)
  assert.deepEqual(recordHealthMission([], { passed: false, missionId: HEALTH_MISSIONS[0].id }), [])
  assert.deepEqual(recordHealthMission([], { passed: true, missionId: 'unknown' }), [])
})
