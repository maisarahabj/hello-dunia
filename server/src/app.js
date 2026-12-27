import { createReviewService } from './review/reviewService.js'
import { requireAdmin } from './middleware/requireAdmin.js'
import { createAdminAnalytics } from './analytics/adminAnalytics.js'
import { adminFilters, ADMIN_EXPORTS } from './analytics/adminReports.js'
import { createLearningAnalytics, analyticsFilters } from './analytics/learningAnalytics.js'
import { executeItemArray } from './activities/itemArrayExecution.js'
import{executeAmmo}from'./activities/ammoExecution.js'
import {executeSwitchMovement} from './activities/switchMovementExecution.js'
import { createServer } from 'node:http'
import { getLearningProgress, openActivity, recordVisualInteraction, recordJavaResult, recordMovementInteraction,recordAmmoInteraction,loadLearningContext,ensureActivityOpen,progressSnapshot } from './services/learningProgress.js'
import { authenticate } from './middleware/authenticate.js'
import { createExecutionLimits } from './middleware/executionLimits.js'
import { executeJava, ExecutionError } from './services/executionService.js'
import { validateExecution } from './validators/executionRequest.js'
import { executeVariables } from './activities/variablesExecution.js'
import { executeHealth } from './activities/healthExecution.js'
import { executeMovement } from './activities/movementExecution.js'
import { executeBooleans } from './activities/booleanExecution.js'
import { executeArithmetic } from './activities/arithmeticExecution.js'
import { createAssistService } from './assist/assistService.js'
import { rememberAttempt } from './assist/attemptHistory.js'
import { describeExecution, executionRecord, learnerResponse } from './diagnostics/executionFeedback.js'
import { wholeSource } from './diagnostics/sourceMap.js'
import { executeOutput, executePhase1Output } from './activities/outputExecution.js'

export function createApp(config, dependencies = {}) {
  const limits = createExecutionLimits(config)
  const verify = dependencies.authenticate || authenticate
  const execute = dependencies.executeJava || executeJava
  const variables = dependencies.executeVariables || executeVariables
  const health = dependencies.executeHealth || executeHealth
  const booleans = dependencies.executeBooleans || executeBooleans
  const switchMovement=dependencies.executeSwitchMovement||executeSwitchMovement
  const movement = dependencies.executeMovement || executeMovement
  const itemArray=dependencies.executeItemArray||executeItemArray
  const ammo=dependencies.executeAmmo||executeAmmo
  const ammoContext=dependencies.loadLearningContext||loadLearningContext
  const recordAmmo=dependencies.recordAmmoInteraction||recordAmmoInteraction
  const recordMovement = dependencies.recordMovementInteraction || recordMovementInteraction
  const arithmetic = dependencies.executeArithmetic || executeArithmetic
  const loadActivity = dependencies.openActivity || openActivity
  const output = dependencies.executeOutput || executeOutput
  const firstOutput = dependencies.executePhase1Output || executePhase1Output
  const saveJava = dependencies.recordJavaResult || recordJavaResult
  const getProgress = dependencies.getLearningProgress || getLearningProgress
  const recordProgress = dependencies.recordVisualInteraction || recordVisualInteraction
  const assist = dependencies.assist || createAssistService(config)
  const analytics = dependencies.analytics || createLearningAnalytics(config)
  const adminAnalytics = dependencies.adminAnalytics || createAdminAnalytics(config)
  const checkAdmin = dependencies.requireAdmin || requireAdmin
  const review = dependencies.review || createReviewService(config)
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      if (res.destroyed) return
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(status === 429 ? { 'Retry-After': '60' } : {}) })
      res.end(JSON.stringify(data))
    }
    // Token-based cross-origin API access; origins are exact deployment URLs.
    const origin = req.headers.origin
    if (origin && config.origins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Expose-Headers', 'Retry-After')
    }
    if (req.method === 'OPTIONS' && req.url?.startsWith('/api/')) {
      if (!origin || !config.origins.includes(origin)) return send(403, { error: 'origin-not-allowed' })
      const method = req.headers['access-control-request-method']
      const headers = (req.headers['access-control-request-headers'] || '').toLowerCase().split(',').map(value => value.trim()).filter(Boolean)
      if (!['GET', 'POST'].includes(method) || headers.some(value => !['authorization', 'content-type'].includes(value))) return send(403, { error: 'cors-request-not-allowed' })
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '600',
      })
      return res.end()
    }
    if (req.url === '/health' && req.method === 'GET') return send(200, { app: 'hello-dunia-server', status: 'ok', javaExecution: 'available', provider: config.provider, configured: Boolean(config.apiKey) || config.provider === 'judge0' })
    if (['/api/review/status', '/api/review/form', '/api/review/submit'].includes(req.url)) {
      try {
        if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed', 403)
        const userId = await verify(req, config)
        if (req.url !== '/api/review/submit') {
          if (req.method !== 'GET') return send(405, { error: 'method-not-allowed' })
          return send(200, await review[req.url.endsWith('/status') ? 'status' : 'form'](userId, req.headers.authorization))
        }
        if (req.method !== 'POST') return send(405, { error: 'method-not-allowed' })
        if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new ExecutionError('json-required', 415)
        const chunks = []; let size = 0
        for await (const chunk of req) { size += chunk.length; if (size > 65536) throw new ExecutionError('request-too-large', 413); chunks.push(chunk) }
        let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new ExecutionError('invalid-json', 400) }
        return send(200, await review.submit(userId, req.headers.authorization, body))
      } catch (error) {
        return send(error instanceof ExecutionError ? error.httpStatus : 503, { error: error instanceof ExecutionError ? error.code : 'review-unavailable', ...(error.form ? { form: error.form } : {}) })
      }
    }
    if (req.url?.split('?')[0].startsWith('/api/admin/')) {
      try {
        const userId = await verify(req, config)
        await checkAdmin(userId, req.headers.authorization, config)
        if (req.method !== 'GET') return send(405, { error: 'method-not-allowed' })
        if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed', 403)
        const path = req.url.split('?')[0], filters = adminFilters(req.url)
        const individual = path.match(/^\/api\/admin\/learners\/([0-9a-f-]{36})\/analytics$/i)
        const exportMatch = path.match(/^\/api\/admin\/exports\/([a-z_]+)\.csv$/)
        const kinds = { '/api/admin/learning-analytics': 'overview', '/api/admin/learners': 'learners', '/api/admin/activities/analytics': 'activities', '/api/admin/errors/analytics': 'errors' }
        if (exportMatch) {
          if (!ADMIN_EXPORTS.includes(exportMatch[1])) throw new ExecutionError('admin-report-not-found', 404)
          const csv = await adminAnalytics.read('export', { ...filters, report: exportMatch[1] })
          res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${exportMatch[1]}.csv"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
          return res.end(csv)
        }
        const kind = individual ? 'individual' : kinds[path]
        if (!kind) throw new ExecutionError('admin-report-not-found', 404)
        return send(200, await adminAnalytics.read(kind, filters, individual?.[1]))
      } catch (error) { return send(error instanceof ExecutionError ? error.httpStatus : 500, { error: error instanceof ExecutionError ? error.code : 'admin-reports-unavailable' }) }
    }
    if (req.url?.split('?')[0] === '/api/learning-analytics') {
      try {
        if (req.method !== 'GET') return send(405, { error: 'method-not-allowed' })
        if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed', 403)
        const userId = await verify(req, config)
        const filters = analyticsFilters(req.url)
        return send(200, await analytics.get(userId, req.headers.authorization, filters))
      } catch (error) { return send(error instanceof ExecutionError ? error.httpStatus : 500, { error: error instanceof ExecutionError ? error.code : 'analytics-unavailable' }) }
    }
    const operatorProgress = req.url?.match(/^\/api\/activities\/(L4P10[123]|L1P1|L[23]P[12]|L4P2|L5P[12]|L6P10[12]|L6P2|L6P202|L7P[12]|L8P[12])\/progress$/)
    if (operatorProgress) {
      try {
        if (!['GET','POST'].includes(req.method)) return send(405, { error: 'method-not-allowed' })
        if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed',403)
        const userId = await verify(req, config)
        if (req.method === 'GET') return send(200, await getProgress(operatorProgress[1],userId,req.headers.authorization,config))
        let body = ''; for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body)>8192) throw new ExecutionError('request-too-large',413) }
        let parsed; try { parsed=JSON.parse(body) } catch { throw new ExecutionError('invalid-json',400) }
        if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).some(key => key !== 'event')) throw new ExecutionError('invalid-interaction',400)
        const updated = await (operatorProgress[1]==='L7P2'?recordAmmo:['L6P2','L6P202'].includes(operatorProgress[1]) ? recordMovement : recordProgress)(operatorProgress[1],parsed.event,userId,req.headers.authorization,config)
        analytics.invalidate(userId); adminAnalytics.invalidate()
        return send(200, updated)
      } catch (error) { return send(error instanceof ExecutionError ? error.httpStatus : 500,{error:error instanceof ExecutionError ? error.code : 'internal-server-error'}) }
    }
    const assistRequest = req.url?.match(/^\/api\/assist(\/hints)?(?:\?activityId=(L\d{1,2}P\d{1,3}))?$/)
    if (assistRequest) {
      const [, hints, activityId] = assistRequest
      const controller = new AbortController()
      const disconnect = () => { if (!res.writableEnded) controller.abort() }
      res.on('close', disconnect)
      try {
        if (!(req.method === 'POST' || (req.method === 'GET' && !hints))) return send(405, { error: 'method-not-allowed' })
        if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed', 403)
        const userId = await verify(req, config)
        if (req.method === 'GET') return send(200, await assist.conversation(activityId, userId, req.headers.authorization))
        if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new ExecutionError('json-required', 415)
        const chunks = []; let bytes = 0
        for await (const chunk of req) { bytes += chunk.length; if (bytes > 65536) throw new ExecutionError('request-too-large', 413); chunks.push(chunk) }
        let body
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new ExecutionError('invalid-json', 400) }
        return send(200, hints ? await assist.recordHint(body, userId, req.headers.authorization) : await assist.ask(body, userId, req.headers.authorization, controller.signal))
      } catch (error) {
        if (!(error instanceof ExecutionError)) console.warn('[assist]', error.name)
        return send(error instanceof ExecutionError ? error.httpStatus : 500, { error: error instanceof ExecutionError ? error.code : 'internal-server-error' })
      } finally { res.off('close', disconnect) }
    }
    const itemArrayRequest=req.url==='/api/activities/L8P2/executions'
    const ammoRequest=req.url==='/api/activities/L7P2/executions'
    const variablesRequest = req.url === '/api/activities/L2P2/executions'
    const healthRequest = req.url === '/api/activities/L3P2/executions'
    const firstOutputRequest = req.url === '/api/activities/L1P1/executions'
    const outputRequest = req.url === '/api/activities/L1P2/executions' || firstOutputRequest
    const arithmeticRequest = req.url === '/api/activities/L4P2/executions'
    const booleanRequest = req.url === '/api/activities/L5P2/executions'
    const switchMovementRequest=req.url==='/api/activities/L6P202/executions'
    const movementRequest = switchMovementRequest||req.url === '/api/activities/L6P2/executions'
    const controlledRequest = itemArrayRequest || movementRequest || variablesRequest || healthRequest || arithmeticRequest || booleanRequest
    const savedActivity = itemArrayRequest?'L8P2':ammoRequest?'L7P2':firstOutputRequest ? 'L1P1' : variablesRequest ? 'L2P2' : healthRequest ? 'L3P2' : arithmeticRequest ? 'L4P2' : booleanRequest ? 'L5P2' : switchMovementRequest ? 'L6P202' : movementRequest ? 'L6P2' : null
    if (req.url !== '/api/executions' && !controlledRequest && !outputRequest && !ammoRequest) return send(404, { error: 'not-found' })
    if (req.method !== 'POST') return send(405, { error: 'method-not-allowed' })
    let release
    const controller = new AbortController()
    const disconnect = () => { if (!res.writableEnded) controller.abort() }
    res.on('close', disconnect)
    try {
      limits.ip(req.socket.remoteAddress)
      if (req.headers.origin && !config.origins.includes(req.headers.origin)) throw new ExecutionError('origin-not-allowed', 403)
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new ExecutionError('json-required', 415)
      const userId = await verify(req, config)
      release = limits.acquire(userId)
      let bytes = 0; const chunks = []
      if (Number(req.headers['content-length']) > config.bodyBytes) throw new ExecutionError('request-too-large', 413)
      for await (const chunk of req) {
        bytes += chunk.length
        if (bytes > config.bodyBytes) throw new ExecutionError('request-too-large', 413)
        chunks.push(chunk)
      }
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
      catch { throw new ExecutionError('invalid-json', 400) }
      if (controlledRequest && (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.mainBody !== 'string')) throw new ExecutionError('invalid-execution-request', 400)
      const ammoSnippet=ammoRequest && body && Object.keys(body).length===1 && typeof body.mainBody==='string'
      const input = validateExecution((controlledRequest || ammoSnippet) ? { sourceCode: body.mainBody } : body, config)
      let ammoLearning
      if(ammoRequest||itemArrayRequest){ammoLearning=await ammoContext(itemArrayRequest?'L8P2':'L7P2',userId,req.headers.authorization,config);ensureActivityOpen(ammoLearning.activity,ammoLearning.progress)}
      const result = itemArrayRequest ? await itemArray(input.sourceCode,ammoLearning.activity,config,{signal:controller.signal,completed:progressSnapshot(ammoLearning).completed,completedMissions:progressSnapshot(ammoLearning).objectives.filter(o=>o.complete).map(o=>o.id)}) : ammoRequest ? await ammo(input.sourceCode,ammoLearning.activity,config,{signal:controller.signal,snippet:ammoSnippet,completed:progressSnapshot(ammoLearning).completed,completedMissions:progressSnapshot(ammoLearning).objectives.filter(o=>o.complete).map(o=>o.id)}) : switchMovementRequest ? await switchMovement(input.sourceCode,await loadActivity('L6P202',userId,req.headers.authorization,config),config,{signal:controller.signal}) : movementRequest ? await movement(input.sourceCode, await loadActivity('L6P2', userId, req.headers.authorization, config), config, { signal: controller.signal }) : firstOutputRequest ? await firstOutput(input, config, { signal: controller.signal }) : variablesRequest ? await variables(input.sourceCode, config, { signal: controller.signal }) : arithmeticRequest ? await arithmetic(input.sourceCode, await loadActivity('L4P2', userId, req.headers.authorization, config), config, { signal: controller.signal }) : booleanRequest ? await booleans(input.sourceCode, await loadActivity('L5P2', userId, req.headers.authorization, config), config, { signal: controller.signal }) : healthRequest ? await health(input.sourceCode, config, { signal: controller.signal }) : outputRequest ? await output(input, config, { signal: controller.signal }) : await execute(input, config, { signal: controller.signal })
      const feedback = describeExecution(result, result.sourceMap ?? wholeSource(input.sourceCode))
      if(itemArrayRequest&&Number.isInteger(result.arrayIndexLength)&&result.arrayIndexLength>=0&&result.arrayIndexLength<=5){
        const length=result.arrayIndexLength,indexes=Array.from({length},(_,i)=>i).join(', ')
        feedback.diagnostics=feedback.diagnostics.map(d=>d.errorCode==='ARRAY_INDEX'?{...d,message:`This array contains ${length} elements.`,hint:length?`Its valid indexes are ${indexes}.`:'Add at least one element before using an index.'}:d)
      }
      const response = learnerResponse(result, feedback)
      if (savedActivity) {
        const record = executionRecord(input.sourceCode, result, feedback)
        const remember = attemptId => rememberAttempt(userId, savedActivity, { attempt_id: attemptId ?? null, attempted_at: new Date().toISOString(), passed_validation: feedback.validationOk === true, submitted_code: record.submittedCode, details: record.details })
        try {
          const saved = await saveJava(savedActivity, { ...result, outcome: feedback.outcome, record }, userId, req.headers.authorization, config)
          response.learningProgress = saved.progress; response.progress = saved.progress; response.attemptId = saved.attemptId
          remember(saved.attemptId)
        } catch (error) {
          // A Phase 2 run is still worth showing when only its save failed.
          if (firstOutputRequest || !(error instanceof ExecutionError) || error.code === 'activity-locked') throw error
          response.progressError = error.code
          remember(null)
        }
      }
      analytics.invalidate(userId); adminAnalytics.invalidate()
      send(200, response)
    } catch (error) {
      // Never log or forward arbitrary fetch errors, credentials or source code.
      if (!(error instanceof ExecutionError) || error.httpStatus >= 500 || error.httpStatus === 403) {
        console.warn('[execution]', JSON.stringify({ route: savedActivity ?? 'java', code: error instanceof ExecutionError ? error.code : 'internal-server-error', upstreamStatus: error instanceof ExecutionError ? error.upstreamStatus : undefined }))
      }
      send(error instanceof ExecutionError ? error.httpStatus : 500, { error: error instanceof ExecutionError ? error.code : 'internal-server-error' })
    } finally { release?.(); res.off('close', disconnect) }
  })
  server.requestTimeout = 15000
  server.headersTimeout = 10000
  server.maxHeadersCount = 50
  return server
}
