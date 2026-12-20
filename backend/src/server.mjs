import { OAuth2Client } from 'google-auth-library'
import { createApp } from './app.mjs'
import { readConfig } from './config.mjs'
import { connectDatabase } from './database.mjs'
import { seedDecemberMenu } from './weekly.mjs'

async function start() {
  const config = readConfig()
  const { db, close } = await connectDatabase(config)
  await seedDecemberMenu(db)
  const google = new OAuth2Client(config.googleClientId)
  const server = createApp({
    db,
    config,
    verifyGoogle: async (idToken) =>
      (
        await google.verifyIdToken({
          idToken,
          audience: config.googleClientId,
        })
      ).getPayload(),
  })

  server.on('error', async (error) => {
    console.error('Could not start the API listener.', error.code)
    await close()
    process.exitCode = 1
  })
  server.listen(config.port, '0.0.0.0', () =>
    console.info('Mess Matters API listening on port', config.port),
  )
  const shutdown = () =>
    server.close(async () => {
      await close()
    })
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}

start().catch((error) => {
  console.error('API startup failed.', error.name === 'Error' ? error.message : error.name)
  process.exitCode = 1
})
