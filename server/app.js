import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createAuthRouter, createRequireAuth } from './auth.js'
import { closeDatabase, createDatabase } from './database.js'

const SERVER_DIRECTORY = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DATABASE_PATH = path.resolve(SERVER_DIRECTORY, '../data/trail-notes.sqlite')
const DEFAULT_STATIC_DIRECTORY = path.resolve(SERVER_DIRECTORY, '../dist')

function isValidTrailId(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
}

export function createApp({
  databasePath = process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH,
  staticDirectory = DEFAULT_STATIC_DIRECTORY,
  isProduction = process.env.NODE_ENV === 'production',
} = {}) {
  const db = createDatabase(databasePath)
  const app = express()
  const requireAuth = createRequireAuth(db)

  app.disable('x-powered-by')
  app.use(express.json({ limit: '16kb' }))

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ success: true, status: 'ok' })
  })

  app.use('/api/auth', createAuthRouter(db, { isProduction }))

  app.get('/api/trails', (req, res) => {
    const searchTerm = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const region = typeof req.query.region === 'string' ? req.query.region.trim() : ''
    const trails = db.prepare(`
      SELECT id, name, park, region, distance, elevation, time, difficulty,
        description, image, image_alt AS imageAlt
      FROM trails
      WHERE (? = '' OR region = ?)
        AND (? = '' OR name LIKE ? OR park LIKE ? OR description LIKE ?)
      ORDER BY name
    `).all(region, region, searchTerm, `%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`)
    res.status(200).json({ success: true, data: trails })
  })

  app.get('/api/trails/:trailId', (req, res) => {
    const trail = db.prepare(`
      SELECT id, name, park, region, distance, elevation, time, difficulty,
        description, image, image_alt AS imageAlt
      FROM trails WHERE id = ?
    `).get(req.params.trailId)
    if (!trail) {
      return res.status(404).json({ success: false, message: 'Trail not found.' })
    }
    return res.status(200).json({ success: true, data: trail })
  })

  app.get('/api/favorites', requireAuth, (req, res) => {
    const favorites = db.prepare(`
      SELECT trails.id, trails.name, trails.park, trails.region, trails.distance,
        trails.elevation, trails.time, trails.difficulty, trails.description,
        trails.image, trails.image_alt AS imageAlt
      FROM saved_trails
      JOIN trails ON trails.id = saved_trails.trail_id
      WHERE saved_trails.user_id = ?
      ORDER BY saved_trails.created_at DESC
    `).all(req.user.id)
    res.status(200).json({ success: true, data: favorites })
  })

  app.put('/api/favorites/:trailId', requireAuth, (req, res) => {
    if (!isValidTrailId(req.params.trailId)) {
      return res.status(400).json({ success: false, message: 'Invalid trail ID.' })
    }
    const trailExists = db.prepare('SELECT 1 FROM trails WHERE id = ?').get(req.params.trailId)
    if (!trailExists) {
      return res.status(404).json({ success: false, message: 'Trail not found.' })
    }
    db.prepare('INSERT OR IGNORE INTO saved_trails (user_id, trail_id) VALUES (?, ?)')
      .run(req.user.id, req.params.trailId)
    return res.status(200).json({
      success: true,
      data: { trailId: req.params.trailId, saved: true },
    })
  })

  app.delete('/api/favorites/:trailId', requireAuth, (req, res) => {
    if (!isValidTrailId(req.params.trailId)) {
      return res.status(400).json({ success: false, message: 'Invalid trail ID.' })
    }
    db.prepare('DELETE FROM saved_trails WHERE user_id = ? AND trail_id = ?')
      .run(req.user.id, req.params.trailId)
    return res.status(200).json({
      success: true,
      data: { trailId: req.params.trailId, saved: false },
    })
  })

  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found.' })
  })

  if (existsSync(staticDirectory)) {
    app.use(express.static(staticDirectory, { index: false, maxAge: isProduction ? '1h' : 0 }))
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
      return res.sendFile(path.join(staticDirectory, 'index.html'), (error) => {
        if (error) next(error)
      })
    })
  }

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error)
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      return res.status(400).json({ success: false, message: 'Request body must be valid JSON.' })
    }
    console.error('Request failed:', error)
    return res.status(500).json({ success: false, message: 'An unexpected server error occurred.' })
  })

  return {
    app,
    db,
    close() {
      closeDatabase(db)
    },
  }
}
