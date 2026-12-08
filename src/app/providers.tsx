import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { useNotice, useUI } from '../shared/lib/ui'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { X, CheckCircle2 } from 'lucide-react'
import { env } from '../shared/api/env'
export const client = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, networkMode: 'offlineFirst', gcTime: 60 * 60 * 1000 },
    mutations: { networkMode: 'always', retry: false },
  },
})
const cacheKey = 'mess-read-cache-v1'
type Entry = { key: readonly unknown[]; data: unknown; updatedAt: number }
export function restoreReads() {
  try {
    const entries = JSON.parse(localStorage.getItem(cacheKey) ?? '[]') as Entry[]
    for (const entry of entries)
      client.setQueryData(entry.key, entry.data, { updatedAt: entry.updatedAt })
  } catch {
    /* An invalid persisted cache can be rebuilt online. */
  }
  client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    try {
      const entries = client
        .getQueryCache()
        .getAll()
        .filter(
          (q) =>
            q.state.status === 'success' &&
            ['me', 'meals', 'meal', 'announcements', 'polls', 'poll', 'favourites'].includes(
              String(q.queryKey[0]),
            ),
        )
        .slice(-30)
        .map((q) => ({ key: q.queryKey, data: q.state.data, updatedAt: q.state.dataUpdatedAt }))
      localStorage.setItem(cacheKey, JSON.stringify(entries))
    } catch {
      /* Storage limits should not interrupt browsing. */
    }
  })
}
export function clearReads() {
  localStorage.removeItem(cacheKey)
  client.clear()
}
export const useOnline = () =>
  useSyncExternalStore(onlineManager.subscribe.bind(onlineManager), () => onlineManager.isOnline())
function PwaUpdate() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  return needRefresh ? (
    <div className="update-banner">
      An app update is ready.
      <button className="button secondary" onClick={() => void updateServiceWorker(true)}>
        Refresh app
      </button>
    </div>
  ) : null
}
function Notices() {
  const { message, clear } = useNotice()
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(clear, 4200)
    return () => clearTimeout(timer)
  }, [message, clear])
  return message ? (
    <div role="status" className="toast">
      <CheckCircle2 size={20} />
      {message}
      <button className="icon-button" aria-label="Dismiss message" onClick={clear}>
        <X size={17} />
      </button>
    </div>
  ) : null
}
export function Providers({ children }: { children: ReactNode }) {
  const theme = useUI((s) => s.theme)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])
  return (
    <QueryClientProvider client={client}>
      {children}
      {!env.VITE_ENABLE_MSW && <PwaUpdate />}
      <Notices />
    </QueryClientProvider>
  )
}
