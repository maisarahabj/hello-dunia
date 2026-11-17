// Small dependency-free health endpoint to test the server folder.
// This is not a Java execution or production Express server.
import { createServer } from 'node:http'

const port = Number(process.env.PORT || 3001)
createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200)
    res.end(JSON.stringify({ app: 'hello-dunia-server', status: 'ok', javaExecution: 'not-implemented' }))
    return
  }
  res.writeHead(404)
  res.end(JSON.stringify({ error: 'not-found' }))
}).listen(port, '127.0.0.1', () => console.log(`Hello Dunia server: http://127.0.0.1:${port}/health`))
