import { loadEnvironment } from './config/environment.js'
import { executionConfig } from './config/executionConfig.js'
import { createApp } from './app.js'

loadEnvironment()
const config = executionConfig()
const port = Number(process.env.PORT || 3001)
const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
const { enabled, provider, apiKey, model } = config.assist
const assistKeyName = provider === 'groq' ? 'GROQ_API_KEY' : 'OPENAI_API_KEY'
const assistMode = !enabled ? 'off (DUNIA_ASSIST_ENABLED=false)' : provider === 'mock' ? 'practice mode, sample replies' : apiKey ? `real AI, ${provider}, ${model}` : `OFFLINE: add ${assistKeyName} to server/.env.local, or set DUNIA_ASSIST_PROVIDER=mock, then restart`
createApp(config).listen(port, host, () => console.log(`Hello Dunia server: http://${host}:${port}/health\nDunia Assist: ${assistMode}`))
