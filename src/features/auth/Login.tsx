import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { ArrowRight, ShieldCheck, Utensils, UserRound } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, keys } from '../../shared/api/client'
import { env } from '../../shared/api/env'
import { Brand, Field } from '../../shared/components/ui'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { startFor, useSession } from './session'
import { Navigate } from 'react-router-dom'
function tokenEmail(token: string) {
  try {
    const part = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')
    const data: unknown = JSON.parse(atob(part))
    return data && typeof data === 'object' && 'email' in data ? String(data.email) : ''
  } catch {
    return ''
  }
}
export function Login({ staff = false }: { staff?: boolean }) {
  const navigate = useNavigate(),
    client = useQueryClient(),
    session = useSession(),
    [error, setError] = useState('')
  const login = useMutation({
    gcTime: 0,
    mutationFn: (input: string | { email: string; password: string }) =>
      typeof input === 'string' ? api.signIn(input) : api.signInStaff(input),
    onSuccess: (user) => {
      client.clear()
      client.setQueryData(keys.me, user)
      navigate(startFor(user), { replace: true })
    },
  })
  function google(token?: string) {
    if (login.isPending) return
    if (
      !token ||
      !tokenEmail(token)
        .toLowerCase()
        .endsWith('@' + env.VITE_ALLOWED_EMAIL_DOMAIN)
    ) {
      setError('Use your @' + env.VITE_ALLOWED_EMAIL_DOMAIN + ' email to sign in.')
      return
    }
    setError('')
    login.mutate(token)
  }
  function staffSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    login.mutate({
      email: String(data.get('email') ?? ''),
      password: String(data.get('password') ?? ''),
    })
    const password = event.currentTarget.elements.namedItem('password')
    if (password instanceof HTMLInputElement) password.value = ''
  }
  if (session.data) return <Navigate to={startFor(session.data)} replace />
  return (
    <main className="login-shell">
      <section className="login-display">
        <Brand />
        <div className="login-art" aria-hidden="true">
          <div />
          <Utensils size={82} strokeWidth={1.2} />
        </div>
        <div>
          <h2>
            Better meals.
            <br />
            Better feedback.
          </h2>
          <p>See the RVCE hostel menu and share feedback on the meals you’re served.</p>
        </div>
      </section>
      <section className="login-main">
        <div className="login-content">
          <div className="login-mobile-brand">
            <Brand />
          </div>
          <span className="tile mint">
            <ShieldCheck size={23} />
          </span>
          <h1>
            {staff ? (
              'Mess staff sign-in'
            ) : (
              <>
                Welcome to
                <br />
                Mess Matters
              </>
            )}
          </h1>
          <p>
            {staff
              ? 'Sign in with your mess staff credentials.'
              : 'Students sign in with their RVCE Google account.'}
          </p>
          {!staff && env.VITE_GOOGLE_CLIENT_ID && (
            <div className="google-signin" aria-label="Student sign-in">
              <GoogleOAuthProvider clientId={env.VITE_GOOGLE_CLIENT_ID}>
                <GoogleLogin
                  hosted_domain={env.VITE_ALLOWED_EMAIL_DOMAIN}
                  theme="outline"
                  shape="pill"
                  size="large"
                  text="continue_with"
                  width="280"
                  onSuccess={(result) => google(result.credential)}
                  onError={() => setError('Google sign-in failed. Please try again.')}
                />
              </GoogleOAuthProvider>
              <small>Use your @{env.VITE_ALLOWED_EMAIL_DOMAIN} email.</small>
            </div>
          )}
          {!staff && !env.VITE_GOOGLE_CLIENT_ID && !env.VITE_ENABLE_MSW && (
            <p className="form-error">
              Google sign-in is unavailable. Ask your administrator to configure it.
            </p>
          )}
          {staff && !env.VITE_ENABLE_MSW && (
            <form className="form staff-signin" onSubmit={staffSignIn}>
              <Field label="Staff email">
                <input name="email" type="email" autoComplete="username" required />
              </Field>
              <Field label="Password">
                <input name="password" type="password" autoComplete="current-password" required />
              </Field>
              <button className="button primary" disabled={login.isPending}>
                Sign in as staff <ArrowRight size={17} />
              </button>
            </form>
          )}
          {env.VITE_ENABLE_MSW && (
            <div className="demo-choices">
              <button
                className="button primary"
                disabled={login.isPending}
                onClick={() =>
                  login.mutate(
                    'demo:' + (staff ? 'admin' : 'student') + '@' + env.VITE_ALLOWED_EMAIL_DOMAIN,
                  )
                }
              >
                {staff ? <ShieldCheck size={17} /> : <UserRound size={17} />}
                {staff ? 'Continue as mess admin' : 'Continue as student'} <ArrowRight size={17} />
              </button>
            </div>
          )}
          {(error || login.error) && (
            <p className="form-error" role="alert">
              {error || login.error?.message}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
