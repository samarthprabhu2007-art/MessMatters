import { hashPassword } from './src/password.mjs'

process.stdin.setEncoding('utf8')
let password = ''
for await (const chunk of process.stdin) password += chunk
password = password.replace(/\r?\n$/, '')

if (password.length < 15 || password.length > 256) {
  console.error('Enter a password between 15 and 256 characters.')
  process.exitCode = 1
} else {
  console.log(await hashPassword(password))
}
