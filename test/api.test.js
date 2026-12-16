import test from 'node:test'
import assert from 'node:assert/strict'
import { MongoClient } from 'mongodb'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { setup } from '../server/app.js'

test('application lifecycle against a disposable MongoDB database', async t => {
  const client = new MongoClient(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017',
    { serverSelectionTimeoutMS: 5000 })
  const db = client.db('roundlog_test_' + randomUUID())
  t.after(async () => {
    try { await db.dropDatabase() } finally { await client.close() }
  })
  const app = await setup(db)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port + '/api/applications'
  function call(method, data, path = '') {
    return fetch(url + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    })
  }
  const item = { company:' Nova ', role:'Intern', action:'Call', date:'2027-02-01', stage:'Applied' }
  assert.deepEqual(await (await fetch(url)).json(), [])
  for (const invalid of [{ date:'2027-02-30' }, { stage:'Invalid' }, { company:' ' }, { role:42 }]) {
    assert.equal((await call('POST', { ...item, ...invalid })).status, 400)
  }
  const pair = await Promise.all([call('POST', item), call('POST', { ...item, company:'nova' })])
  assert.deepEqual(pair.map(r => r.status).sort(), [201,409])
  const created = await pair.find(r => r.ok).json()
  assert.equal(created.company.toLowerCase(), 'nova')
  const path = '/' + created._id
  assert.equal((await call('PUT', { ...item, stage:'Interview' }, path)).status, 200)
  assert.equal((await db.collection('applications').findOne()).stage,'Interview')
  assert.equal((await call('POST', { ...item, company:'Earlier', date:'2027-01-01' })).status,201)
  assert.equal((await (await fetch(url)).json())[0].company,'Earlier')
  assert.equal((await call('DELETE', undefined, '/bad')).status,400)
  assert.equal((await call('DELETE', undefined, path)).status,204)
  assert.equal((await call('DELETE', undefined, path)).status,404)
  assert.equal((await call('PUT', item, path)).status,404)
  assert.equal(await db.collection('applications').countDocuments(),1)
})

