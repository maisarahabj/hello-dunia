/** Hello Dunia: install in an owner-authorised Apps Script project.
 * Script properties: GOOGLE_FORM_ID, GOOGLE_FORMS_SHARED_SECRET,
 * VALIDATION_AUDIT_CONFIRMED=true (see README; custom rules cannot be read).
 * This web app never returns existing participant answers or accepts form IDs
 * other than the configured form. Deploy as owner, access Anyone.
 */
function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
function hex(bytes) { return bytes.map(function (byte) { return ('0' + ((byte + 256) % 256).toString(16)).slice(-2); }).join(''); }
function digest(value) { return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)); }
function reviewFailure(code) { var error = new Error(code); error.reviewCode = code; throw error; }
function authenticateRequest(message, properties) {
  var secret = properties.getProperty('GOOGLE_FORMS_SHARED_SECRET');
  if (!secret || secret.length < 32 || !message || !Number.isFinite(message.timestamp) || Math.abs(Date.now() - message.timestamp) > 300000 || typeof message.nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(message.nonce) || !/^[a-f0-9]{64}$/.test(message.signature)) reviewFailure('unauthorised');
  var unsigned = { timestamp: message.timestamp, nonce: message.nonce, action: message.action, payload: message.payload };
  var expected = hex(Utilities.computeHmacSha256Signature(JSON.stringify(unsigned), secret, Utilities.Charset.UTF_8));
  var difference = 0;
  for (var i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ message.signature.charCodeAt(i);
  if (difference || !message.payload || message.payload.formId !== properties.getProperty('GOOGLE_FORM_ID')) reviewFailure('unauthorised');
  // The durable receipt below provides idempotency even across retries/restarts.
  // A short-lived nonce cache additionally rejects repeated signed requests.
  var cache = CacheService.getScriptCache();
  if (cache.get(message.nonce)) reviewFailure('unauthorised');
  cache.put(message.nonce, 'used', 600);
}
// requiresLogin is deprecated and throws for some forms. That failure must not hide the questions.
function requiresGoogleLogin(form) { try { return form.requiresLogin() === true; } catch (error) { return false; } }
function readSchema(form, properties) {
  var schema = { formId: form.getId(), title: form.getTitle(), description: form.getDescription() || '', acceptsResponses: form.isAcceptingResponses(), issues: [], sections: [{ id: 'intro', title: '', description: '', items: [] }] };
  if (form.collectsEmail() || form.hasLimitOneResponsePerUser() || form.isQuiz() || requiresGoogleLogin(form)) schema.issues.push('Email collection, Google sign-in restrictions, one-response-per-Google-account settings and quizzes are not supported by the anonymous questionnaire.');
  if (properties.getProperty('VALIDATION_AUDIT_CONFIRMED') !== 'true') schema.issues.push('The form owner must confirm that custom response validation is disabled and the form settings have been reviewed.');
  form.getItems().forEach(function (item) {
    var sourceType = String(item.getType()), question = { id: String(item.getId()), title: item.getTitle() || '', description: item.getHelpText() || '', required: false, type: 'unsupported' }, typed;
    if (sourceType === 'PAGE_BREAK') {
      typed = item.asPageBreakItem();
      var navigation = typed.getPageNavigationType();
      if (navigation && String(navigation) !== 'CONTINUE') schema.issues.push('Section branching is not supported: ' + question.title);
      schema.sections.push({ id: question.id, title: question.title, description: question.description, items: [] });
      return;
    }
    if (sourceType === 'SECTION_HEADER') question.type = 'heading';
    else if (sourceType === 'TEXT' || sourceType === 'PARAGRAPH_TEXT') {
      typed = sourceType === 'TEXT' ? item.asTextItem() : item.asParagraphTextItem();
      question.type = sourceType === 'TEXT' ? 'text' : 'paragraph';
    } else if (['MULTIPLE_CHOICE','CHECKBOX','LIST'].indexOf(sourceType) !== -1) {
      typed = sourceType === 'MULTIPLE_CHOICE' ? item.asMultipleChoiceItem() : sourceType === 'CHECKBOX' ? item.asCheckboxItem() : item.asListItem();
      question.type = sourceType === 'MULTIPLE_CHOICE' ? 'choice' : sourceType === 'CHECKBOX' ? 'checkbox' : 'dropdown';
      question.options = typed.getChoices().map(function (choice) {
        if (typeof choice.getPageNavigationType === 'function' && choice.getPageNavigationType()) schema.issues.push('Question branching is not supported: ' + question.title);
        return choice.getValue();
      });
      if (typeof typed.hasOtherOption === 'function' && typed.hasOtherOption()) schema.issues.push('The built-in Other option is not supported: ' + question.title);
    } else if (sourceType === 'SCALE') {
      typed = item.asScaleItem(); question.type = 'scale';
      question.lower = typed.getLowerBound(); question.upper = typed.getUpperBound();
      question.lowerLabel = typed.getLeftLabel() || ''; question.upperLabel = typed.getRightLabel() || '';
    } else schema.issues.push('Unsupported question type ' + sourceType + ': ' + question.title);
    if (typed) question.required = typed.isRequired();
    schema.sections[schema.sections.length - 1].items.push(question);
  });
  schema.issues = Array.from(new Set(schema.issues));
  schema.schemaVersion = digest(JSON.stringify(schema));
  return schema;
}
function validateAnswer(item, value) {
  var empty = value == null || value === '' || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length);
  if (empty) { if (item.required) reviewFailure('invalid-answers'); return false; }
  if (item.type === 'text' || item.type === 'paragraph') { if (typeof value !== 'string' || value.length > 10000) reviewFailure('invalid-answers'); }
  else if (item.type === 'scale') { if (!Number.isInteger(value) || value < item.lower || value > item.upper) reviewFailure('invalid-answers'); }
  else if (item.type === 'checkbox') { if (!Array.isArray(value) || new Set(value).size !== value.length || value.some(function (option) { return item.options.indexOf(option) === -1; })) reviewFailure('invalid-answers'); }
  else if (item.type === 'choice' || item.type === 'dropdown') { if (typeof value !== 'string' || item.options.indexOf(value) === -1) reviewFailure('invalid-answers'); }
  else reviewFailure('unsupported-form');
  return true;
}
function receiptKey(submissionId) {
  if (typeof submissionId !== 'string' || !/^[a-f0-9]{64}$/.test(submissionId)) reviewFailure('invalid-answers');
  return 'receipt.' + submissionId;
}
function readReceipt(properties, key) {
  var value = properties.getProperty(key);
  return value ? JSON.parse(value) : null;
}
function submitResponse(form, properties, payload) {
  var key = receiptKey(payload.submissionId), saved = readReceipt(properties, key);
  if (saved) {
    if (saved.accepted === true) return { ok: true, accepted: true, receiptId: saved.receiptId };
    reviewFailure('submission-pending');
  }
  var schema = readSchema(form, properties);
  if (!schema.acceptsResponses) reviewFailure('form-closed');
  if (schema.schemaVersion !== payload.schemaVersion) reviewFailure('schema-changed');
  if (schema.issues.length) reviewFailure('unsupported-form');
  if (!Array.isArray(payload.answers) || payload.answers.length > 500) reviewFailure('invalid-answers');
  var questions = {}, answers = {}, items = {};
  schema.sections.forEach(function (section) { section.items.forEach(function (item) { if (item.type !== 'heading') questions[item.id] = item; }); });
  form.getItems().forEach(function (item) { items[String(item.getId())] = item; });
  payload.answers.forEach(function (answer) {
    if (!answer || Object.keys(answer).some(function (name) { return name !== 'itemId' && name !== 'value'; }) || !Object.prototype.hasOwnProperty.call(questions, answer.itemId) || Object.prototype.hasOwnProperty.call(answers, answer.itemId)) reviewFailure('invalid-answers');
    answers[answer.itemId] = answer.value;
  });
  var response = form.createResponse();
  Object.keys(questions).forEach(function (id) {
    var question = questions[id], value = answers[id];
    if (!validateAnswer(question, value)) return;
    var source = items[id], typed;
    if (question.type === 'text') typed = source.asTextItem();
    else if (question.type === 'paragraph') typed = source.asParagraphTextItem();
    else if (question.type === 'choice') typed = source.asMultipleChoiceItem();
    else if (question.type === 'checkbox') typed = source.asCheckboxItem();
    else if (question.type === 'dropdown') typed = source.asListItem();
    else if (question.type === 'scale') typed = source.asScaleItem();
    response.withItemResponse(typed.createResponse(value));
  });
  // Write intent BEFORE submitting. If execution is interrupted at Google's
  // submit boundary, a retry is held for owner reconciliation, never duplicated.
  properties.setProperty(key, JSON.stringify({ accepted: false, pendingSince: Date.now() }));
  var submitted = response.submit(), id = submitted.getId();
  if (!id) reviewFailure('submission-pending');
  properties.setProperty(key, JSON.stringify({ accepted: true, receiptId: id }));
  return { ok: true, accepted: true, receiptId: id };
}
function doPost(e) {
  var lock;
  try {
    if (!e || !e.postData || e.postData.contents.length > 100000) reviewFailure('invalid-request');
    var message = JSON.parse(e.postData.contents), properties = PropertiesService.getScriptProperties();
    authenticateRequest(message, properties);
    if (['form','receipt','submit'].indexOf(message.action) === -1) reviewFailure('invalid-request');
    if (message.action === 'receipt') {
      var saved = readReceipt(properties, receiptKey(message.payload.submissionId));
      if (saved && saved.accepted !== true) reviewFailure('submission-pending');
      return jsonResponse(saved ? { ok: true, accepted: true, receiptId: saved.receiptId } : { ok: true, accepted: false });
    }
    var form = FormApp.openById(properties.getProperty('GOOGLE_FORM_ID'));
    if (message.action === 'form') return jsonResponse({ ok: true, form: readSchema(form, properties) });
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) reviewFailure('busy');
    return jsonResponse(submitResponse(form, properties, message.payload));
  } catch (error) {
    return jsonResponse({ ok: false, error: error.reviewCode || 'integration-unavailable' });
  } finally { if (lock) lock.releaseLock(); }
}
function doGet() { return jsonResponse({ ok: false, error: 'post-required' }); }
function authoriseHelloDunia() {
  // Run once from the editor to approve Forms access. No responses are read.
  FormApp.openById(PropertiesService.getScriptProperties().getProperty('GOOGLE_FORM_ID')).getTitle();
}
