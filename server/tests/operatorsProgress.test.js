import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { executionConfig } from '../src/config/executionConfig.js'

test('L4 progress routes authenticate, load saved state and submit input evidence without a Java execution', async () => {
  let saves=0
  const server=createApp(executionConfig({}), {
    authenticate: async req => { assert.equal(req.headers.authorization,'Bearer fixture'); return 'learner' },
    getLearningProgress: async (id,user) => { assert.equal(id,'L4P101'); assert.equal(user,'learner'); return { completed:false,evidence:[],objectives:[] } },
    recordVisualInteraction: async (id,event,user) => { assert.equal(id,'L4P102'); assert.equal(user,'learner'); assert.deepEqual(event,{type:'comparison',operator:'>'}); saves++;return {completed:false} },
    executeJava: async () => { throw Error('Visual activity must not execute Java') },
  })
  server.listen(0,'127.0.0.1');await once(server,'listening')
  try {
    const base=`http://127.0.0.1:${server.address().port}`
    const headers={Authorization:'Bearer fixture','Content-Type':'application/json'}
    assert.equal((await fetch(base+'/api/activities/L4P101/progress',{headers})).status,200)
    assert.equal((await fetch(base+'/api/activities/L4P102/progress',{method:'POST',headers,body:JSON.stringify({event:{type:'comparison',operator:'>'}})})).status,200)
    assert.equal(saves,1)
    assert.equal((await fetch(base+'/api/activities/L4P102/progress',{method:'POST',headers,body:'bad'})).status,400)
  } finally { server.closeAllConnections();await new Promise(resolve=>server.close(resolve)) }
})
