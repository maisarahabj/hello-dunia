import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { evaluateArithmetic, evaluateComparison, evaluateLogical, evaluateOperatorEvidence, formatJavaNumber } from '../../shared/operatorsContract.mjs'

const activities = JSON.parse(readFileSync(new URL('../../docs/phase1-reference.json', import.meta.url)))
const validate = (id, events) => {
  const activity = activities.find(item => item.activity_id === id)
  return evaluateOperatorEvidence(id, activity.game_config, activity.validation_rules, events)
}
const arithmetic = (expression, dataType = 'int') => ({ type: 'arithmetic', expression, dataType })

test('Java int division, remainder, overflow, unary signs and decimal restrictions', () => {
  assert.equal(evaluateArithmetic('7 / 2').value, 3)
  assert.equal(evaluateArithmetic('-7 / 2').value, -3)
  assert.equal(evaluateArithmetic('-7 % 2').value, -1)
  assert.equal(evaluateArithmetic('2147483647 + 1').value, -2147483648)
  assert.equal(evaluateArithmetic('2147483647 * 2147483647').value, 1)
  assert.equal(evaluateArithmetic('-2147483648 / -1').value, -2147483648)
  assert.equal(evaluateArithmetic('0007 / 002').expression, '7 / 2')
  assert.throws(() => evaluateArithmetic('2147483648'), /int operands/)
  assert.throws(() => evaluateArithmetic('7.0 / 2'), /whole-number/)
  assert.throws(() => evaluateArithmetic('2f + 3'), /whole-number/)
  assert.throws(() => evaluateArithmetic('2 / 0'), /ArithmeticException/)
  assert.throws(() => evaluateArithmetic('2 % 0'), /ArithmeticException/)
})

test('floating operands are normalized and float rounds every operation', () => {
  assert.equal(evaluateArithmetic('7 / 2', 'double').formatted, '3.5')
  assert.equal(evaluateArithmetic('7f / 2f', 'float').formatted, '3.5')
  assert.equal(evaluateArithmetic('7 / 2', 'float').expression, '7.0f / 2.0f')
  assert.equal(evaluateArithmetic('16777216 + 1 - 16777216', 'float').value, 0)
  assert.equal(evaluateArithmetic('16777216 + 1 - 16777216', 'double').value, 1)
  assert.equal(evaluateArithmetic('1 / 0', 'double').formatted, 'Infinity')
  assert.equal(evaluateArithmetic('0 / 0', 'float').formatted, 'NaN')
  assert.equal(evaluateArithmetic('1 / -0.0', 'float').formatted, '-Infinity')
  assert.equal(formatJavaNumber(Math.fround(3.14), 'float'), '3.14')
  assert.equal(formatJavaNumber(10000000, 'double'), '1.0E7')
  assert.equal(formatJavaNumber(-0, 'float'), '-0.0')
  assert.throws(() => evaluateArithmetic('2f + 3', 'double'), /f suffix/)
  assert.throws(() => evaluateArithmetic('2d + 3', 'float'), /d suffix/)
})

test('parser supports precedence, parentheses and aliases without evaluating code', () => {
  assert.equal(evaluateArithmetic('2 + 3 X 4').value, 14)
  assert.equal(evaluateArithmetic('(2 + 3) × 4').value, 20)
  assert.equal(evaluateArithmetic('8 ÷ 2 * 2').value, 8)
  assert.equal(evaluateArithmetic('8 / (2 * 2)').value, 2)
  assert.equal(evaluateArithmetic('2 + 3 * 4').mixedPrecedence, true)
  assert.equal(evaluateArithmetic('(2 + 3) * 4').changesOrder, true)
  assert.equal(evaluateArithmetic('(2 * 3) + 4').changesOrder, false)
  for (const input of ['', '(2 + 3', '2 +', '2 3', '2 ** 3', 'Math.sqrt(9)', 'globalThis.alert(1)', '1;2', 'new Date()']) assert.throws(() => evaluateArithmetic(input))
})

test('arithmetic needs one basic calculation and both displayed precedence examples', () => {
  assert.equal(validate('L4P101', []).complete, false)
  assert.deepEqual(validate('L4P101', [arithmetic('1+3')]).objectives.map(x=>x.complete), [true,false])
  assert.deepEqual(validate('L4P101', [arithmetic('3+2*4')]).objectives.map(x=>x.complete), [true,false])
  const events=[arithmetic('1+3'),arithmetic('3+2*4'),arithmetic('(3+2)*4')]
  assert.equal(validate('L4P101', events).complete, true)
  assert.equal(validate('L4P101', [...events,...events]).validEvidence.length,3)
  assert.equal(validate('L4P101', [arithmetic('7%2')]).objectives[0].complete,false)
  assert.equal(validate('L4P101', [arithmetic('1/0','double')]).validEvidence.length,0)
  assert.throws(()=>validate('L4P101', [arithmetic('1/0')]),/ArithmeticException/)
})

test('comparison uses configured operands and unique operator evaluations', () => {
  const events = ['<','>','==','!=','<=','>='].map(operator => ({ type: 'comparison', operator }))
  assert.deepEqual(events.map(e => evaluateComparison(e.operator, 6, 2)), [false,true,false,true,false,true])
  assert.equal(evaluateComparison('>=', 2, 2), true)
  assert.equal(evaluateComparison('<=', 2, 2), true)
  assert.equal(evaluateComparison('!=', 2, 2), false)
  assert.equal(validate('L4P102', Array(6).fill(events[0])).complete, false)
  assert.equal(validate('L4P102', [...events,...events]).validEvidence.length, 6)
  assert.equal(validate('L4P102', events).complete, true)
})

test('logical objectives count four AND, four OR and two NOT combinations only', () => {
  const events = ['&&','||'].flatMap(operator => [false,true].flatMap(a => [false,true].map(b => ({ type:'logical',operator,a,b }))))
  const not = [false,true].map(a => ({ type:'logical',operator:'!',a }))
  assert.equal(evaluateLogical('!', false), true)
  assert.equal(evaluateLogical('&&', true, false), false)
  assert.equal(evaluateLogical('||', true, false), true)
  assert.equal(validate('L4P103', events).complete, false)
  assert.equal(validate('L4P103', [...events, ...not]).complete, true)
  assert.equal(validate('L4P103', [...events, ...not, {...not[0],b:true}]).validEvidence.length, 10)
  assert.equal(validate('L4P103', Array(10).fill(events[0])).complete, false)
  assert.throws(() => validate('L4P103', [{type:'logical',operator:'&&',a:1,b:false}]), /Boolean/)
})
