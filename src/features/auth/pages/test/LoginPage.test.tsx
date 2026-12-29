import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LoginPage from '@/features/auth/pages/LoginPage'
import { I18nProvider } from '@/i18n/I18nProvider'
import {
  resendConfirmation,
  signInWithEmail,
  signUpWithEmail,
} from '@/services/authService'

const auth = vi.hoisted(() => ({ session: null as object | null }))

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ session: auth.session, loading: false }),
}))
vi.mock('@/services/authService', () => ({
  requestPasswordReset: vi.fn(),
  resendConfirmation: vi.fn(),
  signInToDemo: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
}))

const ok = (data: object = {}) => ({ data, error: null }) as never
const failed = (code: string) => ({ data: {}, error: { code } }) as never

function show(entry: string | { pathname: string; state: object }) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Landing</p> },
      { path: '/login', element: <LoginPage /> },
      { path: '/app/dashboard', element: <p>Altar</p> },
    ],
    { initialEntries: ['/', entry], initialIndex: 1 },
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return router
}

const username = () => screen.getByLabelText('Nombre de usuario')
const email = () => screen.getByLabelText('Email')
const password = () => screen.getByLabelText('Contraseña')
const submit = () =>
  userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

async function signUp() {
  await userEvent.type(username(), 'ana_lopez')
  await userEvent.type(email(), 'ana@example.com')
  await userEvent.type(password(), 'secreto-123')
  await submit()
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    auth.session = null
    window.localStorage.setItem('rk_locale', 'es')
    vi.mocked(signUpWithEmail).mockResolvedValue(ok({ session: null }))
    vi.mocked(resendConfirmation).mockResolvedValue(ok())
  })

  it('opens the sign-up form named in the URL', () => {
    show('/login?mode=signup')
    expect(username()).toBeInTheDocument()
  })

  it.each(['/login', '/login?mode=other'])('opens %s to log in', (url) => {
    show(url)
    expect(screen.getByText('Bienvenido de nuevo')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nombre de usuario')).toBeNull()
  })

  it('keeps the form in the URL, and Back still leaves the page', async () => {
    const router = show('/login?mode=signup')
    await userEvent.click(screen.getByRole('button', { name: /Ya tienes/ }))
    expect(router.state.location.search).toBe('')
    await userEvent.click(screen.getByRole('button', { name: /No tienes/ }))
    expect(router.state.location.search).toBe('?mode=signup')
    await router.navigate(-1)
    expect(await screen.findByText('Landing')).toBeInTheDocument()
  })

  it('sends a signed-in person to the app', async () => {
    auth.session = {}
    show('/login?mode=signup')
    expect(await screen.findByText('Altar')).toBeInTheDocument()
  })

  it('still shows the reason a confirmation link failed', () => {
    show({ pathname: '/login', state: { authError: 'auth.callbackError' } })
    expect(screen.getByRole('alert')).toHaveTextContent(/verificar el enlace/)
  })

  it('explains the username before any mistake', () => {
    show('/login?mode=signup')
    expect(username()).toHaveAccessibleDescription(/ana_lopez.*otras personas/)
    expect(username()).toHaveAttribute('maxlength', '24')
  })

  it('marks every wrong field, focuses the first and sends nothing', async () => {
    show('/login?mode=signup')
    await userEvent.type(username(), 'Ana López')
    await submit()
    expect(username()).toBeInvalid()
    expect(username()).toHaveAccessibleDescription(/Usa solo letras sin tilde/)
    expect(username()).toHaveFocus()
    expect(email()).toBeInvalid()
    expect(password()).toBeInvalid()
    expect(signUpWithEmail).not.toHaveBeenCalled()

    await userEvent.type(username(), 'x')
    expect(username()).toBeValid()
    expect(email()).toBeInvalid()
  })

  it('replaces the form with the next step once the account exists', async () => {
    show('/login?mode=signup')
    await signUp()
    const heading = await screen.findByRole('heading', {
      name: 'Revisa tu correo',
    })
    expect(heading).toHaveFocus()
    expect(screen.getByText(/ana@example\.com/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull()
    expect(signUpWithEmail).toHaveBeenCalledTimes(1)
  })

  it('goes back to fix the email without keeping the password', async () => {
    show('/login?mode=signup')
    await signUp()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Usar otro correo' }),
    )
    expect(email()).toHaveFocus()
    expect(email()).toHaveValue('ana@example.com')
    expect(password()).toHaveValue('')
  })

  it('cannot change forms while the account is being created', async () => {
    let finish: (value: never) => void = () => undefined
    vi.mocked(signUpWithEmail).mockReturnValue(
      new Promise<never>((resolve) => {
        finish = resolve
      }),
    )
    const router = show('/login?mode=signup')
    await signUp()
    await userEvent.click(screen.getByRole('button', { name: /Ya tienes/ }))
    expect(router.state.location.search).toBe('?mode=signup')
    finish(ok({ session: null }))
    expect(
      await screen.findByRole('heading', { name: 'Revisa tu correo' }),
    ).toBeInTheDocument()
  })

  it('announces an error that comes back in the focused field', async () => {
    show('/login?mode=signup')
    await userEvent.type(username(), 'é{Enter}')
    await userEvent.type(username(), 'é{Enter}')
    expect(username()).toHaveFocus()
    expect(
      screen.getAllByRole('alert').map((alert) => alert.textContent),
    ).toContain('Usa solo letras sin tilde ni ñ, números y guiones bajos')
  })

  it('gives the same username length in the error and the hint', async () => {
    show('/login?mode=signup')
    await userEvent.type(username(), 'a{Enter}')
    expect(username()).toHaveAccessibleDescription(/entre 2 y 24/)
  })

  describe('resending', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    const resend = () =>
      screen.findByRole('button', { name: 'Reenviar el correo' })
    const waitAMinute = () => act(() => vi.advanceTimersByTime(60_000))

    it('waits a minute before each email', async () => {
      show('/login?mode=signup')
      await signUp()
      await userEvent.click(await resend())
      expect(resendConfirmation).not.toHaveBeenCalled()

      waitAMinute()
      await userEvent.click(await resend())
      expect(await screen.findByText(/te llegará otro enlace/)).toBeVisible()
      expect(await resend()).toHaveFocus()
      await userEvent.click(await resend())
      expect(resendConfirmation).toHaveBeenCalledExactlyOnceWith(
        'ana@example.com',
      )
    })

    it('says why it failed and lets the person retry', async () => {
      vi.mocked(resendConfirmation).mockResolvedValue(
        failed('over_email_send_rate_limit'),
      )
      show('/login?mode=signup')
      await signUp()
      await resend()
      waitAMinute()
      await userEvent.click(await resend())
      expect(await screen.findByRole('alert')).toHaveTextContent(/Espera/)
      await userEvent.click(await resend())
      expect(resendConfirmation).toHaveBeenCalledTimes(2)
    })
  })

  it('keeps the form and shows the error when the server refuses', async () => {
    vi.mocked(signInWithEmail).mockResolvedValue(failed('invalid_credentials'))
    show('/login')
    await userEvent.type(email(), 'ana@example.com')
    await userEvent.type(password(), 'secreto-123')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/incorrectos/),
    )
    expect(email()).toHaveValue('ana@example.com')
  })
})
