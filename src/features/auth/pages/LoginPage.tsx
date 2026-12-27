import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Skull } from 'lucide-react'
import { DemoAccess } from '@/features/auth/components/DemoAccess'
import { useAuth } from '@/features/auth/useAuth'
import {
  requestPasswordReset,
  signInToDemo,
  signInWithEmail,
  signUpWithEmail,
} from '@/services/authService'
import { useI18n, type TranslationKey } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import {
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validatePassword,
  validateUsername,
} from '@/utils/validation'
import Loading from '@/components/animations/Loading'
import { PasswordField, TextField } from '@/components/ui/FormField'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

type Mode = 'login' | 'signup' | 'reset'

interface LoginLocationState {
  /** Set by AuthCallbackPage when a confirmation/recovery link failed. */
  authError?: TranslationKey
}

export default function LoginPage() {
  const { session, loading } = useAuth()
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const initialError = (location.state as LoginLocationState | null)?.authError
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(
    initialError ? t(initialError) : null,
  )
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loading) return <Loading />
  if (session) return <Navigate to="/app/dashboard" replace />

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setMessage(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setMessage(null)

    if (!validateEmail(email)) {
      setError(t('auth.invalidEmail'))
      return
    }

    if (mode === 'signup') {
      const usernameValidation = validateUsername(username)
      if (!usernameValidation.valid) {
        setError(t(usernameValidation.messageKey ?? 'auth.invalidUsername'))
        return
      }
    }

    if (mode !== 'reset') {
      const passwordValidation = validatePassword(password)
      if (!passwordValidation.valid) {
        setError(t(passwordValidation.messageKey ?? 'auth.invalidPassword'))
        return
      }
    }

    setBusy(true)
    try {
      if (mode === 'reset') {
        const { error: resetError } = await requestPasswordReset(email)
        if (resetError) throw resetError
        setMessage(t('auth.resetSent'))
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await signUpWithEmail(
          email,
          password,
          username,
        )
        if (signUpError) throw signUpError
        if (data.session) {
          navigate('/app/dashboard', { replace: true })
        } else {
          setMessage(t('auth.signupConfirm'))
        }
      } else {
        const { error: signInError } = await signInWithEmail(email, password)
        if (signInError) throw signInError
        navigate('/app/dashboard', { replace: true })
      }
    } catch (authError) {
      setError(errorMessage(authError, t))
    } finally {
      setBusy(false)
    }
  }

  const handleDemo = async () => {
    setError(null)
    setMessage(null)
    setBusy(true)
    try {
      await signInToDemo(locale)
      // The app opens as soon as there is a session, before the data is ready.
      await queryClient.invalidateQueries()
    } catch (demoError) {
      setError(errorMessage(demoError, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ritual-black px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-4 flex justify-end">
          <LanguageSwitcher />
        </div>
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <Skull size={40} className="text-ritual-accent" aria-hidden="true" />
          <h1 className="font-display text-2xl font-semibold">RitualKiller</h1>
          <p className="text-sm text-zinc-400">
            {mode === 'signup'
              ? t('auth.createAccount')
              : mode === 'reset'
                ? t('auth.forgot')
                : t('auth.welcomeBack')}
          </p>
        </div>

        <Card className="sm:p-6">
          {error && (
            <div className="mb-4">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          {message && (
            <div className="mb-4">
              <Alert tone="success">{message}</Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            {mode === 'signup' && (
              <TextField
                label={t('auth.usernameLabel')}
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                minLength={2}
                maxLength={30}
                required
                autoComplete="username"
              />
            )}

            <TextField
              label={t('auth.emailLabel')}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
            />

            {mode !== 'reset' && (
              <PasswordField
                label={t('auth.passwordLabel')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={PASSWORD_MIN_LENGTH}
                required
                autoComplete={
                  mode === 'signup' ? 'new-password' : 'current-password'
                }
                hint={
                  mode === 'signup' ? t('auth.passwordRequirements') : undefined
                }
              />
            )}

            <Button type="submit" disabled={busy} className="w-full">
              {busy
                ? t('common.loading')
                : mode === 'signup'
                  ? t('auth.signup')
                  : mode === 'reset'
                    ? t('auth.sendLink')
                    : t('auth.login')}
            </Button>
          </form>

          <div className="mt-4 flex flex-col items-center gap-1 text-sm text-zinc-400">
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="min-h-11 hover:text-white"
              >
                {t('auth.forgot')}
              </button>
            )}
            <button
              type="button"
              onClick={() => switchMode(mode === 'signup' ? 'login' : 'signup')}
              className="min-h-11 hover:text-white"
            >
              {mode === 'signup' ? t('auth.hasAccount') : t('auth.noAccount')}
            </button>
            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="min-h-11 hover:text-white"
              >
                {t('common.back')}
              </button>
            )}
          </div>
        </Card>

        {mode === 'login' && (
          <DemoAccess busy={busy} onEnter={() => void handleDemo()} />
        )}

        <Link
          to="/"
          className="mt-6 block min-h-11 text-center text-sm text-zinc-400 hover:text-white"
        >
          {t('common.back')}
        </Link>
      </div>
    </main>
  )
}
