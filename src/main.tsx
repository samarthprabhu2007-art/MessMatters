import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { Providers, restoreReads } from './app/providers'
import { router } from './app/router'
import { env } from './shared/api/env'
import '@fontsource-variable/inter'
import './styles/app.css'
async function start() {
  if (env.VITE_ENABLE_MSW) {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
  }
  restoreReads()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  )
}
void start().catch((error) => {
  console.error(error)
  const root = document.getElementById('root')
  if (root)
    root.innerHTML =
      '<main class="startup"><h1>Couldn’t start Mess Matters</h1><p>Refresh to try again. If the problem persists, check the local setup.</p><button class="button primary" id="startup-retry">Refresh</button></main>'
  document.getElementById('startup-retry')?.addEventListener('click', () => location.reload())
})
