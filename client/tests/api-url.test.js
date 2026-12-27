import test from 'node:test'
import assert from 'node:assert/strict'
import { apiUrl } from '../src/lib/apiUrl.js'

test('API URLs retain local proxy paths and route hosted requests, including queries, to the backend', () => {
  assert.equal(apiUrl('/api/executions', ''), '/api/executions')
  assert.equal(apiUrl('/api/assist?activityId=L5P2', 'https://backend.example/'), 'https://backend.example/api/assist?activityId=L5P2')
  for (const base of ['http://backend.example', 'https://user:pass@backend.example', 'https://backend.example/api', 'https://backend.example?key=secret']) assert.throws(() => apiUrl('/api/executions', base))
  assert.throws(() => apiUrl('https://elsewhere.example', 'https://backend.example'))
})
