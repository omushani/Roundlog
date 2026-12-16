import express from 'express'
import { ObjectId } from 'mongodb'
import { validate } from '../shared.js'

export function createApp(collection) {
  const app = express()
  app.use(express.json({ limit: '8kb' }))
  app.use(express.static('dist'))
  const route = '/api/applications'
  app.param('id', (req, res, next, id) => {
    if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid ID.' })
    req.key = { _id: new ObjectId(id) }
    next()
  })
  app.get(route, async (req, res) => {
    res.json(await collection.find().sort({ date: 1, _id: 1 }).toArray())
  })
  function parse(req, res, next) {
    const error = validate(req.body)
    if (error) return res.status(400).json({ error })
    const { company, role, action, date, stage } = req.body
    req.record = { company: company.trim(), role: role.trim(), action: action.trim(), date, stage }
    next()
  }
  app.post(route, parse, async (req, res) => {
    const result = await collection.insertOne(req.record)
    res.status(201).json({ ...req.record, _id: result.insertedId })
  })
  app.put(route + '/:id', parse, async (req, res) => {
    const saved = await collection.findOneAndUpdate(req.key, { $set: req.record }, { returnDocument: 'after' })
    if (!saved) return res.status(404).json({ error: 'Application no longer exists.' })
    res.json(saved)
  })
  app.delete(route + '/:id', async (req, res) => {
    const result = await collection.deleteOne(req.key)
    if (!result.deletedCount) return res.status(404).json({ error: 'Application no longer exists.' })
    res.status(204).end()
  })
  app.use((req, res) => res.status(404).json({ error: 'Unknown route.' }))
  app.use((error, req, res, next) => {
    if (error.code === 11000) return res.status(409).json({ error: 'Company and role already tracked.' })
    if (error.status === 413) return res.status(413).json({ error: 'Request too large.' })
    if (error.status === 400) return res.status(400).json({ error: 'Invalid JSON.' })
    res.status(503).json({ error: 'Database unavailable. Please retry.' })
  })
  return app
}

export async function setup(db) {
  const collection = db.collection('applications')
  await collection.createIndex({ company: 1, role: 1 }, {
    unique: true, collation: { locale: 'en', strength: 2 }
  })
  return createApp(collection)
}

