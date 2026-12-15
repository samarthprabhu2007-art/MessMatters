import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }
const deriveKey = (password, salt) => derive(password, salt, 32, options)

export const passwordHashPattern = /^scrypt:[a-f0-9]{32}:[a-f0-9]{64}$/

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await deriveKey(password, salt)
  return 'scrypt:' + salt.toString('hex') + ':' + key.toString('hex')
}

export async function matchesPassword(password, hash) {
  const [, salt, expected] = hash.split(':')
  const key = await deriveKey(password, Buffer.from(salt, 'hex'))
  return timingSafeEqual(key, Buffer.from(expected, 'hex'))
}
