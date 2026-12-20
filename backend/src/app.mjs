import { createServer } from 'node:http'
import { adminRoutes } from './admin.mjs'
import { createAuth } from './auth.mjs'
import { consumeRateLimit } from './database.mjs'
import { Problem, writeJson } from './http.mjs'
import { studentRoutes } from './student.mjs'

const prefix = '/api/v1'
const allowedMethods = 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
const writeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function createApp({ db, config, verifyGoogle, logger = console }) {
  const auth = createAuth(db, config, verifyGoogle)
  const routes = [...auth.routes, ...studentRoutes, ...adminRoutes]

  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'private, no-store')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    response.setHeader('Vary', 'Origin')

    try {
      const url = new URL(request.url, 'http://api.internal')
      const method = request.method
      if (method === 'GET' && (url.pathname === '/health' || url.pathname === prefix + '/health')) {
        try {
          await db.ping()
          return writeJson(response, 200, { ok: true })
        } catch {
          throw new Problem(503, 'The database is unavailable.')
        }
      }
      if (!url.pathname.startsWith(prefix + '/')) throw new Problem(404, 'API route not found.')
      const path = url.pathname.slice(prefix.length)
      const origin = request.headers.origin
      const allowedOrigin = config.origins.has(origin)
      if (allowedOrigin) {
        response.setHeader('Access-Control-Allow-Origin', origin)
        response.setHeader('Access-Control-Allow-Credentials', 'true')
      }
      if (method === 'OPTIONS') {
        if (!allowedOrigin) throw new Problem(403, 'This request origin is not allowed.')
        response.writeHead(204, {
          'Access-Control-Allow-Methods': allowedMethods,
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600',
        })
        return response.end()
      }
      if ((origin || writeMethods.has(method)) && !allowedOrigin) {
        throw new Problem(403, 'This request origin is not allowed.')
      }

      const endpoint = routes.find((entry) => entry.method === method && entry.path.test(path))
      if (!endpoint) throw new Problem(404, 'API route not found.')
      const user = endpoint.access === 'public' ? null : await auth.currentUser(request)
      if (endpoint.access !== 'public' && !user) throw new Problem(401, 'Please sign in.')
      if (endpoint.access === 'admin' && user.role !== 'mess_admin') {
        throw new Problem(403, 'Mess administrator access required.')
      }
      if (endpoint.access === 'student' && user.role !== 'student') {
        throw new Problem(403, 'Student access required.')
      }
      if (user && writeMethods.has(method)) {
        await consumeRateLimit(db.rateLimits, user.id + ':write', 60, 60)
      }
      const id = endpoint.path.exec(path).groups?.id
      const value = await endpoint.handle({ request, response, url, id, user, db, config })
      writeJson(response, 200, value)
    } catch (error) {
      request.resume()
      if (error instanceof Problem) {
        if (error.status === 429) response.setHeader('Retry-After', '60')
        return writeJson(response, error.status, { message: error.message })
      }
      logger.error('API request failed', {
        method: request.method,
        error: error.name,
        code: error.code,
      })
      writeJson(response, 500, { message: 'Something went wrong. Please try again.' })
    }
  })
  server.requestTimeout = 30_000
  server.headersTimeout = 15_000
  return server
}
