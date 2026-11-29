import { loadEnvironment } from './config/environment.js'
import { executionConfig } from './config/executionConfig.js'
import { createApp } from './app.js'

loadEnvironment()
const config = executionConfig()
const port = Number(process.env.PORT || 3001)
createApp(config).listen(port, '127.0.0.1', () => console.log(`Hello Dunia server: http://127.0.0.1:${port}/health`))
