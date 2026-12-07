import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Router } from 'express'

const SESSION_COOKIE = 'trail_notes_session'
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7
const SESSION_DURATION_MS = SESSION_DURATION_SECONDS * 1000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,30}$/

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function getCookie(req, name) {
  const cookieHeader = req.get('cookie') || ''
  for (const cookie of cookieHeader.split(';')) {
    const [key, ...valueParts] = cookie.trim().split('=')
    if (key === name) return valueParts.join('=')
  }
  return null
}

function cookieOptions(isProduction) {
  return [
    `${SESSION_COOKIE}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
    ...(isProduction ? ['Secure'] : []),
  ].join('; ')
}

function setSessionCookie(res, token, isProduction) {
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE}=${token}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_DURATION_SECONDS}`,
    ...(isProduction ? ['Secure'] : []),
  ].join('; '))
}

export function createAuthRouter(db, { isProduction = false } = {}) {
  const router = Router()
  const requireAuth = createRequireAuth(db)
  const findUserById = db.prepare(
    'SELECT id, username, email, created_at FROM users WHERE id = ?',
  )

  router.post('/register', async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : ''
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!USERNAME_PATTERN.test(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.',
      })
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' })
    }
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and no more than 72 UTF-8 bytes.',
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    try {
      const result = db.prepare(
        'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      ).run(username, email, passwordHash)
      const user = findUserById.get(result.lastInsertRowid)
      return res.status(201).json({ success: true, data: user })
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({
          success: false,
          message: 'That username or email is already registered.',
        })
      }
      throw error
    }
  })

  router.post('/login', async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required.',
      })
    }

    const user = db.prepare(
      'SELECT id, username, email, password_hash FROM users WHERE username = ? COLLATE NOCASE',
    ).get(username)
    const passwordIsValid = user
      ? await bcrypt.compare(password, user.password_hash)
      : false

    if (!user || !passwordIsValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
      })
    }

    const token = randomBytes(32).toString('base64url')
    const expiresAt = Date.now() + SESSION_DURATION_MS
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now())
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .run(hashToken(token), user.id, expiresAt)
    setSessionCookie(res, token, isProduction)
    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: { id: user.id, username: user.username, email: user.email },
    })
  })

  router.get('/me', requireAuth, (req, res) =>
    res.status(200).json({ success: true, data: req.user }))

  router.post('/logout', (req, res) => {
    const token = getCookie(req, SESSION_COOKIE)
    if (token) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
    }
    res.setHeader('Set-Cookie', cookieOptions(isProduction))
    return res.status(200).json({ success: true, message: 'Signed out.' })
  })

  return router
}

export function createRequireAuth(db) {
  const findSession = db.prepare(`
    SELECT users.id, users.username, users.email, users.created_at
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `)

  return function requireAuth(req, res, next) {
    const token = getCookie(req, SESSION_COOKIE)
    const session = token ? findSession.get(hashToken(token), Date.now()) : null
    if (!session) {
      return res.status(401).json({ success: false, message: 'Sign in to continue.' })
    }
    req.user = session
    return next()
  }
}
