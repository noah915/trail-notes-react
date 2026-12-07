import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'

const SERVER_DIRECTORY = path.dirname(fileURLToPath(import.meta.url))
const STATIC_DIRECTORY = path.resolve(SERVER_DIRECTORY, '../dist')
const port = Number(process.env.PORT) || 3001
const { app, close } = createApp({ staticDirectory: STATIC_DIRECTORY })

const server = app.listen(port, '0.0.0.0', () => {
  console.info(`Trail Notes server listening on port ${port}`)
})

function shutdown() {
  server.close(() => {
    close()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
