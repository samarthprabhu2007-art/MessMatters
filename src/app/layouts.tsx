import { useEffect, useState } from 'react'
import {
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Download,
  Heart,
  House,
  Lightbulb,
  Menu,
  MessageSquareWarning,
  Moon,
  Radio,
  Sun,
  WifiOff,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from '../features/auth/session'
import { Brand, initials } from '../shared/components/ui'
import { api } from '../shared/api/client'
import { syncQueue, useQueue } from '../shared/api/offline'
import { useNotice, useUI } from '../shared/lib/ui'
import { clearReads, useOnline } from './providers'
const studentLinks = [
  ['/', 'Today', House],
  ['/menu', 'Full menu', CalendarDays],
  ['/announcements', 'Announcements', Bell],
  ['/suggestions', 'Suggestions', Lightbulb],
  ['/favourites', 'Favourites', Heart],
] as const
const adminLinks = [
  ['/admin', 'Dashboard', ChartNoAxesCombined],
  ['/admin/menu', 'Menu editor', CalendarDays],
  ['/admin/announcements', 'Announcements', Bell],
  ['/admin/issues', 'Issues', MessageSquareWarning],
  ['/admin/polls', 'Polls', Radio],
  ['/admin/budget', 'Budget', CircleDollarSign],
  ['/admin/reports/monthly', 'Monthly report', ClipboardList],
] as const
interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: string }>
}
export function useSignOut() {
  const navigate = useNavigate(),
    location = useLocation(),
    { show, clear } = useNotice()
  return useMutation({
    mutationFn: api.signOut,
    onSuccess: () => {
      clear()
      clearReads()
      navigate(location.pathname.startsWith('/admin') ? '/admin/login' : '/login', {
        replace: true,
      })
    },
    onError: (error) => show(error.message),
  })
}
export function Layout({ admin = false }: { admin?: boolean }) {
  const { data: user } = useSession(),
    client = useQueryClient(),
    location = useLocation()
  const [expanded, setExpanded] = useState(false),
    [install, setInstall] = useState<InstallEvent | null>(null)
  const links = admin ? adminLinks : studentLinks
  const active = links.find(([path]) => path === location.pathname)
  const online = useOnline(),
    count = useQueue((s) => s.queue.filter((x) => x.userId === user?.id).length)
  const { theme, setTheme } = useUI()
  const signOut = useSignOut()
  useEffect(() => {
    if (online && user?.id) void syncQueue(client, user.id)
  }, [client, online, user?.id])
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstall(e as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])
  function renderLinks() {
    return links.map(([path, title, Icon]) => (
      <NavLink key={path} to={path} end onClick={() => setExpanded(false)}>
        <Icon size={19} />
        <span>{title}</span>
      </NavLink>
    ))
  }
  async function installApp() {
    if (!install) return
    await install.prompt()
    await install.userChoice
    setInstall(null)
  }
  const topTitle =
    active?.[1] ??
    (location.pathname.startsWith('/meal/')
      ? 'Meal details'
      : location.pathname.startsWith('/polls/')
        ? 'Meal poll'
        : 'Profile')
  return (
    <div className={'app-shell ' + (admin ? 'admin-shell' : 'student-shell')}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className={'sidebar ' + (expanded ? 'expanded' : '')}>
        <NavLink
          to={admin ? '/admin' : '/'}
          className="sidebar-brand"
          onClick={() => setExpanded(false)}
        >
          <Brand />
        </NavLink>
        <div className="sidebar-section">
          <div className="eyebrow">{admin ? 'MESS ADMIN' : 'WORKSPACE'}</div>
          <nav className="side-links" aria-label={admin ? 'Admin' : 'Student'}>
            {renderLinks()}
          </nav>
        </div>
        <div className="sidebar-bottom">
          {install && (
            <button className="side-action" onClick={() => void installApp()}>
              <Download size={18} /> Install app
            </button>
          )}
          <button
            className="side-action"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}{' '}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          {admin ? (
            <button
              className="side-person"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
              aria-label="Sign out"
            >
              <span className="avatar">{initials(user?.name ?? 'Admin')}</span>
              <span>
                <strong>Mess Admin</strong>
                <small>Sign out</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ) : (
            <NavLink className="side-person" to="/profile">
              <span className="avatar">{initials(user?.name ?? 'Student')}</span>
              <span>
                <strong>{user?.name}</strong>
                <small>Student account</small>
              </span>
              <ChevronRight size={15} />
            </NavLink>
          )}
        </div>
      </aside>
      {admin && expanded && (
        <button
          className="nav-scrim"
          aria-label="Close navigation"
          onClick={() => setExpanded(false)}
        />
      )}
      <div className="workspace">
        <header className="topbar">
          {admin && (
            <button
              className="icon-button mobile-menu"
              aria-label={expanded ? 'Close navigation' : 'Open navigation'}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <X size={22} /> : <Menu size={22} />}
            </button>
          )}
          {!admin && (
            <NavLink className="mobile-brand" to="/">
              <Brand />
            </NavLink>
          )}
          <div className="breadcrumbs">
            <span>{admin ? 'Mess admin' : 'Student portal'}</span>
            <ChevronRight size={14} />
            <strong>{topTitle}</strong>
          </div>
          <div className="top-actions">
            {!admin && (
              <NavLink
                to="/announcements"
                className="icon-button bell-button"
                aria-label="Announcements"
              >
                <Bell size={19} />
              </NavLink>
            )}
            {admin ? (
              <span className="avatar" title={user?.name}>
                {initials(user?.name ?? 'Admin')}
              </span>
            ) : (
              <NavLink to="/profile" className="avatar" aria-label="Profile">
                {initials(user?.name ?? 'Student')}
              </NavLink>
            )}
          </div>
        </header>
        <main id="main" className="main-content" tabIndex={-1}>
          {(!online || count > 0) && (
            <div className="connection" role="status">
              <WifiOff size={17} />
              {online ? 'Sync pending' : 'You’re offline'}
              {count > 0
                ? ' · ' +
                  count +
                  ' ' +
                  (count === 1 ? 'change' : 'changes') +
                  ' will sync on reconnect'
                : ''}
            </div>
          )}
          <Outlet />
        </main>
      </div>
      {!admin && (
        <nav className="bottom-nav" aria-label="Student mobile">
          {renderLinks()}
        </nav>
      )}
    </div>
  )
}
