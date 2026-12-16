import { MongoClient } from 'mongodb'
import { setup } from './app.js'

const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/roundlog',
  { serverSelectionTimeoutMS: 5000 })
const port = Number(process.env.PORT || 3000)
try {
  const app = await setup(client.db())
  app.listen(port, '127.0.0.1', () => console.log('Roundlog at http://127.0.0.1:' + port))
} catch {
  console.error('Startup failed. Check MongoDB availability, URI and index permissions.')
  await client.close()
  process.exitCode = 1
}

