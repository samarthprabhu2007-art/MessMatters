import assert from 'node:assert/strict'
import test from 'node:test'
import { createAuth } from '../src/auth.mjs'
import { readConfig } from '../src/config.mjs'
import { hashPassword } from '../src/password.mjs'

const config = {
  production: true,
  domain: 'rvce.edu.in',
  sessionSeconds: 3600,
}

function fakeDatabase() {
  const users = new Map()
  const sessions = new Map()
  const attempts = new Map()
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
    rateLimits: {
      async findOneAndUpdate({ _id }) {
        const count = (attempts.get(_id) ?? 0) + 1
        attempts.set(_id, count)
        return { count }
      },
    },
    stored: sessions,
  }
}

function jsonRequest(body, cookie) {
  return {
    headers: { 'content-type': 'application/json', cookie },
    async *iterator() {
      yield Buffer.from(JSON.stringify(body))
    },
  }
}
const tokenRequest = (idToken) => jsonRequest({ idToken })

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
      role: 'student',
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

test('staff sign-in requires the configured password and rotation expires staff sessions', async () => {
  const password = 'fixture password for staff sign-in'
  const staff = { email: 'admin@rvce.edu.in', passwordHash: await hashPassword(password) }
  const db = fakeDatabase()
  const auth = createAuth(db, { ...config, staff })
  const login = auth.routes.find((route) => route.path.test('/auth/staff'))
  let cookie
  const response = { setHeader: (_, value) => (cookie = value) }
  const signIn = (body) => login.handle({ request: jsonRequest(body), response })
  await assert.rejects(signIn({ email: 'other@rvce.edu.in', password }), { status: 401 })
  await assert.rejects(signIn({ email: staff.email, password: 'incorrect' }), { status: 401 })
  assert.equal(db.stored.size, 0)
  const user = await signIn({ email: staff.email.toUpperCase(), password })
  assert.equal(user.role, 'mess_admin')
  assert.equal(user.email, staff.email)
  const request = { headers: { cookie: cookie.split(';')[0] } }
  assert.deepEqual(await auth.currentUser(request), user)
  assert.equal(await createAuth(db, config).currentUser(request), null)
  const rotated = { ...staff, passwordHash: await hashPassword(password) }
  assert.equal(await createAuth(db, { ...config, staff: rotated }).currentUser(request), null)
  db.rateLimits.findOneAndUpdate = async () => ({ count: 11 })
  await assert.rejects(signIn({ email: staff.email, password }), { status: 429 })
  const disabled = createAuth(db, config).routes.find((route) => route.path.test('/auth/staff'))
  await assert.rejects(disabled.handle({ request: jsonRequest({}) }), { status: 503 })
})

test('production configuration requires exact HTTPS origins and a valid staff credential pair', () => {
  const env = {
    NODE_ENV: 'production',
    APP_ORIGINS: 'https://mess.example',
    GOOGLE_CLIENT_ID: 'demo.apps.googleusercontent.com',
    MONGODB_URI: 'mongodb://localhost',
  }
  assert.equal(readConfig(env).staff, undefined)
  assert.throws(() => readConfig({ ...env, APP_ORIGINS: 'http://mess.example' }), /APP_ORIGINS/)
  assert.throws(() => readConfig({ ...env, STAFF_LOGIN_EMAIL: 'bad-email' }), /STAFF_LOGIN_EMAIL/)
  assert.throws(
    () => readConfig({ ...env, STAFF_LOGIN_EMAIL: 'admin@rvce.edu.in', STAFF_PASSWORD_HASH: 'plain' }),
    /STAFF_PASSWORD_HASH/,
  )
})
