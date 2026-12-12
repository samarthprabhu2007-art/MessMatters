import assert from 'node:assert/strict'
import test from 'node:test'
import { createAuth } from '../src/auth.mjs'
import { readConfig } from '../src/config.mjs'

const config = {
  production: true,
  domain: 'rvce.edu.in',
  admins: new Set(['admin@rvce.edu.in']),
  sessionSeconds: 3600,
}

function fakeDatabase() {
  const users = new Map()
  const sessions = new Map()
  return {
    users: {
      async findOneAndUpdate({ _id }, { $set }) {
        const record = { _id, ...$set }
        users.set(_id, record)
        return record
      },
      async findOne({ _id }) {
        return users.get(_id)
      },
    },
    sessions: {
      async insertOne(record) {
        sessions.set(record._id, record)
      },
      async findOne({ _id, expiresAt }) {
        const record = sessions.get(_id)
        return record?.expiresAt > expiresAt.$gt ? record : null
      },
      async deleteOne({ _id }) {
        sessions.delete(_id)
      },
    },
    stored: sessions,
  }
}

function tokenRequest(idToken, cookie) {
  return {
    headers: { 'content-type': 'application/json', cookie },
    async *iterator() {
      yield Buffer.from(JSON.stringify({ idToken }))
    },
  }
}

test('only verified RVCE Workspace identities receive sessions, and logout revokes them', async () => {
  const claims = {
    sub: 'google-subject',
    hd: 'rvce.edu.in',
    email_verified: true,
    email: 'ADMIN@rvce.edu.in',
  }
  const db = fakeDatabase()
  const auth = createAuth(db, config, async (token) => {
    if (token === 'invalid') throw new Error('verification rejected')
    if (token === 'personal-account') return { ...claims, hd: undefined }
    if (token === 'unverified') return { ...claims, email_verified: false }
    if (token === 'wrong-domain') return { ...claims, email: 'admin@example.com' }
    return claims
  })
  const [, logout] = auth.routes
  const [login] = auth.routes
  let cookie
  const response = {
    setHeader: (name, value) => {
      assert.equal(name, 'Set-Cookie')
      cookie = value
    },
  }
  await assert.rejects(login.handle({ request: tokenRequest('invalid'), response }), {
    status: 401,
  })
  for (const token of ['personal-account', 'unverified', 'wrong-domain']) {
    await assert.rejects(login.handle({ request: tokenRequest(token), response }), { status: 403 })
  }
  assert.equal(db.stored.size, 0)
  const user = await login.handle({ request: tokenRequest('valid'), response })
  assert.deepEqual(
    { id: user.id, role: user.role, email: user.email },
    {
      id: 'google-subject',
      role: 'mess_admin',
      email: 'admin@rvce.edu.in',
    },
  )
  assert.match(
    cookie,
    /^__Host-mess_session=.{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=3600; Secure$/,
  )
  const request = { headers: { cookie: cookie.split(';')[0] } }
  const stored = [...db.stored.keys()][0]
  assert.match(stored, /^[a-f0-9]{64}$/)
  assert.ok(!cookie.includes(stored))
  assert.deepEqual(await auth.currentUser(request), user)
  await logout.handle({ request, response })
  assert.match(cookie, /Max-Age=0/)
  assert.equal(await auth.currentUser(request), null)
})

test('production configuration requires exact HTTPS origins and RVCE admin email addresses', () => {
  const env = {
    NODE_ENV: 'production',
    APP_ORIGINS: 'https://mess.example',
    GOOGLE_CLIENT_ID: 'demo.apps.googleusercontent.com',
    MONGODB_URI: 'mongodb://localhost',
    ADMIN_EMAILS: 'Admin@rvce.edu.in',
  }
  assert.ok(readConfig(env).admins.has('admin@rvce.edu.in'))
  assert.throws(() => readConfig({ ...env, APP_ORIGINS: 'http://mess.example' }), /APP_ORIGINS/)
  assert.throws(() => readConfig({ ...env, ADMIN_EMAILS: 'admin@gmail.com' }), /ADMIN_EMAILS/)
})
