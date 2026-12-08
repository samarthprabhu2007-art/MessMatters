import { z } from 'zod'
export const env = z
  .object({
    VITE_API_BASE_URL: z
      .string()
      .regex(/^(\/[^/]|https?:\/\/)/)
      .default('/api/v1')
      .transform((v) => v.replace(/\/$/, '')),
    VITE_ENABLE_MSW: z
      .enum(['true', 'false'])
      .default(import.meta.env.DEV ? 'true' : 'false')
      .transform((v) => v === 'true'),
    VITE_GOOGLE_CLIENT_ID: z.string().default(''),
    VITE_ALLOWED_EMAIL_DOMAIN: z
      .string()
      .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i)
      .default('rvce.edu.in'),
  })
  .parse(import.meta.env)
export const apiBase = env.VITE_API_BASE_URL
