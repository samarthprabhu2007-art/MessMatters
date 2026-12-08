import { LogOut, Moon, Sun } from 'lucide-react'
import { useUI } from '../../shared/lib/ui'
import { Heading, initials } from '../../shared/components/ui'
import { useSession } from './session'
import { useSignOut } from '../../app/layouts'
export function Profile() {
  const user = useSession().data,
    signOut = useSignOut(),
    { theme, setTheme } = useUI()
  if (!user) return null
  return (
    <>
      <Heading title="Profile" sub="Manage your account and appearance." />
      <section className="card panel profile-card">
        <div className="inline">
          <span className="avatar avatar-large">{initials(user.name)}</span>
          <div>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>Hostel</dt>
            <dd>{user.hostelBlock ?? '—'}</dd>
          </div>
          <div>
            <dt>Year</dt>
            <dd>{user.year ?? '—'}</dd>
          </div>
        </dl>
        <div className="between">
          <strong>Appearance</strong>
          <button
            className="button secondary"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}{' '}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
        <button
          className="button danger"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate()}
        >
          <LogOut size={17} /> Sign out
        </button>
      </section>
    </>
  )
}
