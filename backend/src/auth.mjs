import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { jsonBody, Problem, route, valid } from './http.mjs'

const tokenInput = z.object({ idToken: z.string().min(1).max(12000) })
const digest = (token) => createHash('sha256').update(token).digest('hex')

export function createAuth(db, config, verifyGoogle) {
  const cookieName = config.production ? '__Host-mess_session' : 'mess_session'
  const readToken = (request) => {
    const value = request.headers.cookie
      ?.split(';')
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1)
    return /^[A-Za-z0-9_-]{43}$/.test(value ?? '') ? value : undefined
  }
  function cookie(response, token, seconds) {
    const secure = config.production ? '; Secure' : ''
    response.setHeader(
      'Set-Cookie',
      cookieName + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + seconds + secure,
    )
  }

  function publicUser(user) {
    return {
      id: user._id,
      email: user.email,
      name: user.name,
      role: config.admins.has(user.email) ? 'mess_admin' : 'student',
      hostelBlock: user.hostelBlock,
      year: user.year,
    }
  }

  async function currentUser(request) {
    const token = readToken(request)
    if (!token) return null
    const session = await db.sessions.findOne({
      _id: digest(token),
      expiresAt: { $gt: new Date() },
    })
    if (!session) return null
    const user = await db.users.findOne({ _id: session.userId })
    return user ? publicUser(user) : null
  }

  async function signIn({ request, response }) {
    const { idToken } = valid(tokenInput, await jsonBody(request))
    let identity
    try {
      identity = await verifyGoogle(idToken)
    } catch {
      throw new Problem(401, 'Google sign-in could not be verified. Please try again.')
    }
    const email = identity?.email?.trim().toLowerCase()
    if (
      !identity?.sub ||
      identity.email_verified !== true ||
      identity.hd?.toLowerCase() !== config.domain ||
      email?.split('@')[1] !== config.domain ||
      !z.string().email().safeParse(email).success
    ) {
      throw new Problem(403, 'Sign in with your @' + config.domain + ' Google Workspace account.')
    }

    const user = await db.users.findOneAndUpdate(
      { _id: identity.sub },
      {
        $set: {
          email,
          name: identity.name?.trim().slice(0, 200) || email,
          lastSignInAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' },
    )
    const oldToken = readToken(request)
    const token = randomBytes(32).toString('base64url')
    await db.sessions.insertOne({
      _id: digest(token),
      userId: user._id,
      expiresAt: new Date(Date.now() + config.sessionSeconds * 1000),
    })
    if (oldToken) await db.sessions.deleteOne({ _id: digest(oldToken) })
    cookie(response, token, config.sessionSeconds)
    return publicUser(user)
  }

  async function signOut({ request, response }) {
    const token = readToken(request)
    if (token) await db.sessions.deleteOne({ _id: digest(token) })
    cookie(response, '', 0)
    return { ok: true }
  }

  return {
    currentUser,
    routes: [
      route('POST', '/auth/google', 'public', signIn),
      route('POST', '/auth/logout', 'public', signOut),
      route('GET', '/me', 'user', ({ user }) => user),
    ],
  }
}
