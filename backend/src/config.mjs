import { z } from 'zod'
import { passwordHashPattern } from './password.mjs'

const values = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_ORIGINS: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().regex(/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/),
  ALLOWED_EMAIL_DOMAIN: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/)
    .default('rvce.edu.in'),
  STAFF_LOGIN_EMAIL: z.string().trim().toLowerCase().default(''),
  STAFF_PASSWORD_HASH: z.string().trim().default(''),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
  MONGODB_DATABASE: z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/)
    .default('mess_matters'),
  SESSION_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  DAILY_BUDGET_INR: z.coerce.number().min(0).max(1e9).default(400000),
  DEVIATION_CONFIRMATION_COUNT: z.coerce.number().int().min(1).max(100).default(3),
})

export function readConfig(environment = process.env) {
  const parsed = values.safeParse(environment)
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')
    throw new Error('Missing or invalid API environment variables: ' + keys)
  }
  const env = parsed.data
  const production = env.NODE_ENV === 'production'
  const origins = new Set(
    env.APP_ORIGINS.split(',').map((entry) => {
      const value = entry.trim()
      const url = new URL(value)
      if (
        value !== url.origin ||
        (url.protocol !== 'https:' && (production || url.protocol !== 'http:'))
      ) {
        throw new Error('APP_ORIGINS must contain full origins without paths or trailing slashes.')
      }
      return url.origin
    }),
  )
  let staff
  if (env.STAFF_LOGIN_EMAIL || env.STAFF_PASSWORD_HASH) {
    if (!z.string().email().safeParse(env.STAFF_LOGIN_EMAIL).success) {
      throw new Error('STAFF_LOGIN_EMAIL must be a valid email address.')
    }
    if (!passwordHashPattern.test(env.STAFF_PASSWORD_HASH)) {
      throw new Error('Generate STAFF_PASSWORD_HASH with backend/hash-staff-password.mjs.')
    }
    staff = { email: env.STAFF_LOGIN_EMAIL, passwordHash: env.STAFF_PASSWORD_HASH }
  }
  return {
    production,
    origins,
    staff,
    domain: env.ALLOWED_EMAIL_DOMAIN,
    googleClientId: env.GOOGLE_CLIENT_ID,
    mongoUri: env.MONGODB_URI,
    mongoDatabase: env.MONGODB_DATABASE,
    port: env.PORT,
    sessionSeconds: env.SESSION_HOURS * 3600,
    dailyBudget: env.DAILY_BUDGET_INR,
    deviationThreshold: env.DEVIATION_CONFIRMATION_COUNT,
  }
}
