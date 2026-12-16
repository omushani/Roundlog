import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { MongoClient } from 'mongodb'
import { setup } from '../server/app.js'

const client = new MongoClient(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017')
const db = client.db('roundlog_browser_' + randomUUID())
const browser = await chromium.launch({ channel: 'chrome' })
let server
try {
  const app = await setup(db)
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  await page.goto('http://127.0.0.1:' + server.address().port)
  const click = name => page.getByRole('button', { name }).click()
  await click(/Add application/)
  await page.getByLabel(/^company$/i).fill('Orbit Labs')
  await page.getByLabel(/^role$/i).fill('Intern')
  await page.getByLabel('Next action').fill('Book interview')
  await page.getByLabel('Due date').fill('2027-01-07')
  await click('Save application')
  await page.locator('article').waitFor()
  await page.reload()
  await click('Edit')
  await page.getByLabel('Stage').selectOption('Interview')
  await click('Save application')
  await page.locator('article .Interview').waitFor()
  await click(/Applied/)
  await page.getByText(/No matching/).waitFor()
  await click(/Interview/)
  await page.getByRole('searchbox').fill('orbit')
  await page.setViewportSize({ width: 390, height: 850 })
  await page.locator('article').waitFor()
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  page.once('dialog', dialog => dialog.accept())
  await click('Delete')
  await page.getByText(/Add your first application/).waitFor()
  assert.equal(await db.collection('applications').countDocuments(), 0)
  console.log('Browser lifecycle passed')
} finally {
  await browser.close()
  server?.close()
  try { await db.dropDatabase() } finally { await client.close() }
}


