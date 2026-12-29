import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Skull } from 'lucide-react'
import { DemoAccess } from '@/features/auth/components/DemoAccess'
import { SignupConfirmation } from '@/features/auth/components/SignupConfirmation'
import { useAuth } from '@/features/auth/useAuth'
import {
  requestPasswordReset,
  signInToDemo,
  signInWithEmail,
  signUpWithEmail,
} from '@/services/authService'
import { useI18n, type TranslationKey } from '@/i18n'
import { errorKey } from '@/lib/errors'
import {
  PASSWORD_MIN_LENGTH,
  SIGNUP_USERNAME_MAX_LENGTH,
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
type Field = 'username' | 'email' | 'password'
type FieldErrors = Partial<Record<Field, TranslationKey>>

/** The mode lives in the URL, so links can open it and reloading keeps it. */
function modeFromParam(value: string | null): Mode {
  return value === 'signup' || value === 'reset' ? value : 'login'
}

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
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = modeFromParam(searchParams.get('mode'))
  const formRef = useRef<HTMLFormElement>(null)
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<TranslationKey | null>(
    initialError ?? null,
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState<TranslationKey | null>(null)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loading) return <Loading />
  if (session) return <Navigate to="/app/dashboard" replace />

  const switchMode = (next: Mode) => {
    setSearchParams(next === 'login' ? {} : { mode: next }, { replace: true })
    setError(null)
    setFieldErrors({})
    setMessage(null)
    setUnconfirmedEmail(null)
  }

  const changeEmail = () => {
    flushSync(() => setUnconfirmedEmail(null))
    formRef.current
      ?.querySelector<HTMLInputElement>('input[type="email"]')
      ?.focus()
  }

  const clearFieldError = (field: Field) =>
    setFieldErrors((current) => ({ ...current, [field]: undefined }))

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {}
    if (mode === 'signup') {
      const result = validateUsername(username)
      if (!result.valid)
        errors.username =
          result.messageKey === 'validation.usernameLength'
            ? 'auth.usernameLength'
            : (result.messageKey ?? 'auth.invalidUsername')
    }
    if (!validateEmail(email)) errors.email = 'auth.invalidEmail'
    if (mode !== 'reset') {
      const result = validatePassword(password)
      if (!result.valid)
        errors.password = result.messageKey ?? 'auth.invalidPassword'
    }
    return errors
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setMessage(null)

    const errors = validate()
    // Render the errors first, so the focused field is already marked.
    flushSync(() => setFieldErrors(errors))
    if (Object.keys(errors).length > 0) {
      formRef.current
        ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
        ?.focus()
      return
    }

    setBusy(true)
    try {
      if (mode === 'reset') {
        const { error: resetError } = await requestPasswordReset(email)
        if (resetError) throw resetError
        setMessage('auth.resetSent')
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
          setPassword('')
          setUnconfirmedEmail(email)
        }
      } else {
        const { error: signInError } = await signInWithEmail(email, password)
        if (signInError) throw signInError
        navigate('/app/dashboard', { replace: true })
      }
    } catch (authError) {
      setError(errorKey(authError))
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
      setError(errorKey(demoError))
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

        {unconfirmedEmail ? (
          <SignupConfirmation
            email={unconfirmedEmail}
            onChangeEmail={changeEmail}
            onLogin={() => switchMode('login')}
          />
        ) : (
          <Card className="sm:p-6">
            {error && (
              <div className="mb-4">
                <Alert tone="error">{t(error)}</Alert>
              </div>
            )}
            {message && (
              <div className="mb-4">
                <Alert tone="success">{t(message)}</Alert>
              </div>
            )}

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="space-y-3"
              noValidate
            >
              {mode === 'signup' && (
                <TextField
                  label={t('auth.usernameLabel')}
                  type="text"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value)
                    clearFieldError('username')
                  }}
                  hint={t('auth.usernameHint')}
                  error={fieldErrors.username ? t(fieldErrors.username) : null}
                  minLength={2}
                  maxLength={SIGNUP_USERNAME_MAX_LENGTH}
                  required
                  autoComplete="username"
                />
              )}

              <TextField
                label={t('auth.emailLabel')}
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  clearFieldError('email')
                }}
                error={fieldErrors.email ? t(fieldErrors.email) : null}
                required
                autoComplete="email"
              />

              {mode !== 'reset' && (
                <PasswordField
                  label={t('auth.passwordLabel')}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    clearFieldError('password')
                  }}
                  error={fieldErrors.password ? t(fieldErrors.password) : null}
                  minLength={PASSWORD_MIN_LENGTH}
                  required
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  hint={
                    mode === 'signup'
                      ? t('auth.passwordRequirements')
                      : undefined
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
                  disabled={busy}
                  onClick={() => switchMode('reset')}
                  className="min-h-11 hover:text-white disabled:opacity-50"
                >
                  {t('auth.forgot')}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  switchMode(mode === 'signup' ? 'login' : 'signup')
                }
                className="min-h-11 hover:text-white disabled:opacity-50"
              >
                {mode === 'signup' ? t('auth.hasAccount') : t('auth.noAccount')}
              </button>
              {mode === 'reset' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => switchMode('login')}
                  className="min-h-11 hover:text-white disabled:opacity-50"
                >
                  {t('common.back')}
                </button>
              )}
            </div>
          </Card>
        )}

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
