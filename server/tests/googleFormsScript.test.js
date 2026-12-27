import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { createHash, createHmac, randomUUID } from 'node:crypto'
const source = readFileSync(new URL('../../integrations/google-forms/Code.gs', import.meta.url), 'utf8')
function environment() {
  const secret = 'local-test-only-google-forms-secret-value', values = new Map([['GOOGLE_FORM_ID','test-form'],['GOOGLE_FORMS_SHARED_SECRET',secret],['VALIDATION_AUDIT_CONFIRMED','true']]), cached = new Map()
  const properties = { getProperty: key => values.get(key) || null, setProperty: (key,value) => values.set(key,value) }
  const state = { open: true, submitted: 0, submitFailure: false, email: false, choices: ['Useful','N/A'], branching: false }
  function item(id, type, required = false) {
    const value = { getId: () => id, getType: () => type, getTitle: () => `Question ${id}`, getHelpText: () => 'Test description', isRequired: () => required, createResponse: answer => ({ id, answer }), getChoices: () => state.choices.map(option => ({ getValue: () => option, getPageNavigationType: () => state.branching ? 'GO_TO_PAGE' : null })), hasOtherOption: () => false, getLowerBound: () => 1, getUpperBound: () => 5, getLeftLabel: () => 'Low', getRightLabel: () => 'High', getPageNavigationType: () => 'CONTINUE' }
    for (const method of ['asTextItem','asParagraphTextItem','asMultipleChoiceItem','asCheckboxItem','asListItem','asScaleItem','asPageBreakItem']) value[method] = () => value
    return value
  }
  const items = [item(1,'TEXT',true),item(2,'MULTIPLE_CHOICE',true),item(3,'PAGE_BREAK'),item(4,'PARAGRAPH_TEXT'),item(5,'CHECKBOX'),item(6,'LIST'),item(7,'SCALE',true),item(8,'SECTION_HEADER')]
  const form = { getId: () => 'test-form', getTitle: () => state.title || 'Dummy questionnaire', getDescription: () => 'Not the research form', isAcceptingResponses: () => state.open, collectsEmail: () => state.email, hasLimitOneResponsePerUser: () => false, isQuiz: () => false, requiresLogin: () => false, getItems: () => items, getResponses: () => { throw new Error('Existing responses must not be read') }, createResponse: () => { const response = { withItemResponse: () => response, submit: () => { state.submitted++; if(state.submitFailure) throw new Error('Unknown upstream outcome'); return { getId: () => 'receipt-from-google' } } }; return response } }
  const context = vm.createContext({ PropertiesService: { getScriptProperties: () => properties }, CacheService: { getScriptCache: () => ({ get: key => cached.get(key), put: (key,value) => cached.set(key,value) }) }, ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: content => ({ content, setMimeType() { return this } }) }, FormApp: { openById: id => { assert.equal(id,'test-form'); return form } }, Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (_algorithm,input) => [...createHash('sha256').update(input).digest()], computeHmacSha256Signature: (input,key) => [...createHmac('sha256',key).update(input).digest()] }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) } })
  vm.runInContext(source, context)
  function call(action, payload = {}, override = {}) {
    const unsigned = { timestamp: Date.now(), nonce: randomUUID(), action, payload: { formId: 'test-form', ...payload } }
    const message = { ...unsigned, signature: createHmac('sha256',secret).update(JSON.stringify(unsigned)).digest('hex'), ...override }
    return JSON.parse(context.doPost({ postData: { contents: JSON.stringify(message) } }).content)
  }
  const answers = [{itemId:'1',value:'A test answer'},{itemId:'2',value:'N/A'},{itemId:'5',value:['Useful']},{itemId:'6',value:'Useful'},{itemId:'7',value:4}]
  return { state, values, items, call, answers }
}
test('Apps Script dynamically serialises supported items and sections, preserves stable IDs and catches unsupported settings', () => {
  const { call, state, values } = environment(), initial = call('form').form
  assert.equal(initial.sections.length,2)
  assert.equal(initial.sections[0].items[0].id,'1')
  assert.deepEqual(initial.sections[0].items[1].options,['Useful','N/A'])
  assert.equal(initial.issues.length,0)
  state.title='Changed in Forms'; assert.notEqual(call('form').form.schemaVersion,initial.schemaVersion)
  state.branching=true; assert.ok(call('form').form.issues.some(issue=>issue.includes('branching')))
  state.branching=false; values.set('VALIDATION_AUDIT_CONFIRMED','false'); assert.ok(call('form').form.issues.length)
})
test('Apps Script authenticates signed requests and prevents arbitrary form access', () => {
  const { call } = environment()
  assert.equal(call('form',{}, {signature:'0'.repeat(64)}).error,'unauthorised')
  assert.equal(call('form',{formId:'another-form'}).error,'unauthorised')
  assert.equal(call('delete-responses').error,'invalid-request')
})
test('Forms receives one genuine submission; repeated calls return its receipt without reading prior answers', () => {
  const { call, state, answers } = environment(), schema=call('form').form
  const payload={submissionId:'a'.repeat(64),schemaVersion:schema.schemaVersion,answers}
  assert.equal(call('submit',payload).accepted,true)
  assert.equal(call('submit',payload).accepted,true)
  assert.equal(call('receipt',{submissionId:payload.submissionId}).accepted,true)
  assert.equal(state.submitted,1)
})
test('closed, edited and invalid questionnaires cannot submit, and an uncertain outcome never causes an automatic duplicate', () => {
  const { call, state, answers } = environment(), schema=call('form').form
  const payload={submissionId:'b'.repeat(64),schemaVersion:schema.schemaVersion,answers}
  state.open=false; assert.equal(call('submit',payload).error,'form-closed'); assert.equal(state.submitted,0)
  state.open=true; assert.equal(call('submit',{...payload,answers:[]}).error,'invalid-answers')
  assert.equal(call('submit',{...payload,schemaVersion:'a'.repeat(64)}).error,'schema-changed')
  state.submitFailure=true; assert.equal(call('submit',payload).ok,false); assert.equal(state.submitted,1)
  assert.equal(call('submit',payload).error,'submission-pending'); assert.equal(state.submitted,1)
})

test('a failing retired sign-in check never hides the questions, while a real restriction is still reported', () => {
  const check = requiresLogin => vm.runInNewContext(`${source}\n;requiresGoogleLogin(form)`, { form: { requiresLogin } })
  assert.equal(check(() => { throw new Error('Failed to edit the form.') }), false)
  assert.equal(check(undefined), false)
  assert.equal(check(() => false), false)
  assert.equal(check(() => true), true)
})
