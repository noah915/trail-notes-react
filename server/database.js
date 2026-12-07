import { mkdirSync } from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { trails as seedTrails } from '../src/trailData.js'

export function createDatabase(databasePath) {
  if (databasePath !== ':memory:') {
    mkdirSync(path.dirname(databasePath), { recursive: true })
  }

  const db = new Database(databasePath)
  db.pragma('foreign_keys = ON')
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trails (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      park TEXT NOT NULL,
      region TEXT NOT NULL,
      distance TEXT NOT NULL,
      elevation TEXT NOT NULL,
      time TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      description TEXT NOT NULL,
      image TEXT NOT NULL,
      image_alt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_trails (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trail_id TEXT NOT NULL REFERENCES trails(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, trail_id)
    );
  `)

  const seedTrail = db.prepare(`
    INSERT OR IGNORE INTO trails (
      id, name, park, region, distance, elevation, time, difficulty,
      description, image, image_alt
    ) VALUES (
      @id, @name, @park, @region, @distance, @elevation, @time, @difficulty,
      @description, @image, @imageAlt
    )
  `)
  const seedAllTrails = db.transaction((items) => {
    for (const trail of items) seedTrail.run(trail)
  })
  seedAllTrails(seedTrails)

  return db
}

export function closeDatabase(db) {
  db.close()
}
