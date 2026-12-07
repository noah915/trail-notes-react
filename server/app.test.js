import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createApp } from './app.js'

let temporaryDirectory
let databasePath
let server
let system
let baseUrl
let sessionCookie

async function startServer() {
  system = createApp({ databasePath, staticDirectory: '/missing-static-directory' })
  server = system.app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
}

async function stopServer() {
  if (!server) return
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
  server = null
  system.close()
  system = null
}

async function request(pathname, { body, cookie = sessionCookie, ...options } = {}) {
  const headers = new Headers(options.headers)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (cookie) headers.set('Cookie', cookie)
  return fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

before(async () => {
  temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'trail-notes-tests-'))
  databasePath = path.join(temporaryDirectory, 'test.sqlite')
  await startServer()
})

after(async () => {
  await stopServer()
  await rm(temporaryDirectory, { recursive: true, force: true })
})

test('catalog supports search, trail details, and invalid identifiers', async () => {
  const search = await request('/api/trails?q=blue')
  assert.equal(search.status, 200)
  const searchData = await search.json()
  assert.deepEqual(searchData.data.map((trail) => trail.id), ['blue-lake'])

  const detail = await request('/api/trails/blue-lake')
  assert.equal(detail.status, 200)
  assert.equal((await detail.json()).data.name, 'Blue Lake Trail')

  const missing = await request('/api/trails/does-not-exist')
  assert.equal(missing.status, 404)
})

test('registration validates input and rejects duplicate accounts', async () => {
  const invalid = await request('/api/auth/register', {
    method: 'POST',
    body: { username: 'no', email: 'not-an-email', password: 'short' },
    cookie: null,
  })
  assert.equal(invalid.status, 400)
  assert.match((await invalid.json()).message, /Username/)

  const oversizedUtf8Password = await request('/api/auth/register', {
    method: 'POST',
    body: { username: 'weekend-hiker', email: 'hiker@example.test', password: 'é'.repeat(37) },
    cookie: null,
  })
  assert.equal(oversizedUtf8Password.status, 400)
  assert.match((await oversizedUtf8Password.json()).message, /72 UTF-8 bytes/)

  const registered = await request('/api/auth/register', {
    method: 'POST',
    body: {
      username: 'weekend-hiker',
      email: 'hiker@example.test',
      password: 'correct-horse-battery',
    },
    cookie: null,
  })
  assert.equal(registered.status, 201)
  const user = await registered.json()
  assert.equal(user.data.username, 'weekend-hiker')
  assert.equal('password_hash' in user.data, false)

  const duplicate = await request('/api/auth/register', {
    method: 'POST',
    body: {
      username: 'WEEKEND-HIKER',
      email: 'other@example.test',
      password: 'correct-horse-battery',
    },
    cookie: null,
  })
  assert.equal(duplicate.status, 409)
})

test('authentication protects and persists account-specific favorite CRUD', async () => {
  const unauthorized = await request('/api/favorites', { cookie: null })
  assert.equal(unauthorized.status, 401)

  const wrongPassword = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'weekend-hiker', password: 'incorrect-password' },
    cookie: null,
  })
  assert.equal(wrongPassword.status, 401)

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'weekend-hiker', password: 'correct-horse-battery' },
    cookie: null,
  })
  assert.equal(login.status, 200)
  sessionCookie = login.headers.get('set-cookie').split(';')[0]

  const profile = await request('/api/auth/me')
  assert.equal(profile.status, 200)
  assert.equal((await profile.json()).data.username, 'weekend-hiker')

  const invalidTrail = await request('/api/favorites/unknown-trail', {
    method: 'PUT',
  })
  assert.equal(invalidTrail.status, 404)

  const saved = await request('/api/favorites/blue-lake', { method: 'PUT' })
  assert.equal(saved.status, 200)
  assert.equal((await saved.json()).data.saved, true)

  const favorites = await request('/api/favorites')
  assert.deepEqual((await favorites.json()).data.map((trail) => trail.id), ['blue-lake'])

  const secondUser = await request('/api/auth/register', {
    method: 'POST',
    body: {
      username: 'other-hiker',
      email: 'other-hiker@example.test',
      password: 'a-different-password',
    },
    cookie: null,
  })
  assert.equal(secondUser.status, 201)
  const secondLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'other-hiker', password: 'a-different-password' },
    cookie: null,
  })
  const secondCookie = secondLogin.headers.get('set-cookie').split(';')[0]
  const otherFavorites = await request('/api/favorites', { cookie: secondCookie })
  assert.deepEqual((await otherFavorites.json()).data, [])

  await stopServer()
  await startServer()

  const afterRestart = await request('/api/favorites')
  assert.equal(afterRestart.status, 200)
  assert.deepEqual((await afterRestart.json()).data.map((trail) => trail.id), ['blue-lake'])

  const removed = await request('/api/favorites/blue-lake', { method: 'DELETE' })
  assert.equal(removed.status, 200)
  assert.deepEqual((await (await request('/api/favorites')).json()).data, [])

  const logout = await request('/api/auth/logout', { method: 'POST' })
  assert.equal(logout.status, 200)
  sessionCookie = null
  assert.equal((await request('/api/favorites')).status, 401)
})
