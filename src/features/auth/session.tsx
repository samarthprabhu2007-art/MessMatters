import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { api, ApiError, keys } from '../../shared/api/client'
import type { User } from '../../shared/api/schema'
import { QueryState, Skeleton } from '../../shared/components/ui'
export const startFor = (user: User) => (user.role === 'mess_admin' ? '/admin' : '/')
export const useSession = () =>
  useQuery({ queryKey: keys.me, queryFn: api.me, staleTime: 60_000, retry: false })
export function RequireAuth() {
  const session = useSession()
  const location = useLocation()
  const loginPath = location.pathname.startsWith('/admin') ? '/admin/login' : '/login'
  if (session.isPending)
    return (
      <main className="startup">
        <Skeleton />
      </main>
    )
  if (session.error instanceof ApiError && session.error.status === 401)
    return <Navigate to={loginPath} replace />
  if (!session.data)
    return (
      <main className="startup">
        <QueryState error={session.error} retry={session.refetch} />
      </main>
    )
  return <Outlet />
}
export function RequireRole({ role }: { role: User['role'] }) {
  const { data: user } = useSession()
  if (!user) return <Navigate to={role === 'mess_admin' ? '/admin/login' : '/login'} replace />
  return user.role === role ? <Outlet /> : <Navigate to={startFor(user)} replace />
}
