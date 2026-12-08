import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { ArrowRight, ShieldCheck, Utensils, UserRound } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, keys } from '../../shared/api/client'
import { env } from '../../shared/api/env'
import { Brand } from '../../shared/components/ui'
import { useState } from 'react'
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
export function Login() {
  const navigate = useNavigate(),
    client = useQueryClient(),
    session = useSession(),
    [error, setError] = useState('')
  const login = useMutation({
    mutationFn: api.signIn,
    onSuccess: (user) => {
      client.clear()
      client.setQueryData(keys.me, user)
      navigate(startFor(user), { replace: true })
    },
  })
  function google(token?: string) {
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
            Welcome to
            <br />
            Mess Matters
          </h1>
          <p>Sign in with your RVCE account.</p>
          {env.VITE_GOOGLE_CLIENT_ID && (
            <GoogleOAuthProvider clientId={env.VITE_GOOGLE_CLIENT_ID}>
              <GoogleLogin
                hosted_domain={env.VITE_ALLOWED_EMAIL_DOMAIN}
                onSuccess={(result) => google(result.credential)}
                onError={() => setError('Google sign-in failed. Please try again.')}
              />
            </GoogleOAuthProvider>
          )}
          {!env.VITE_GOOGLE_CLIENT_ID && !env.VITE_ENABLE_MSW && (
            <p className="form-error">
              Google sign-in is unavailable. Ask your administrator to configure it.
            </p>
          )}
          {env.VITE_ENABLE_MSW && (
            <div className="demo-choices">
              <p className="eyebrow">TRY THE DEMO</p>
              <button
                className="button primary"
                disabled={login.isPending}
                onClick={() => login.mutate('demo:student@' + env.VITE_ALLOWED_EMAIL_DOMAIN)}
              >
                <UserRound size={17} /> Continue as student <ArrowRight size={17} />
              </button>
              <button
                className="button secondary"
                disabled={login.isPending}
                onClick={() => login.mutate('demo:admin@' + env.VITE_ALLOWED_EMAIL_DOMAIN)}
              >
                <ShieldCheck size={17} /> Continue as mess admin <ArrowRight size={17} />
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
