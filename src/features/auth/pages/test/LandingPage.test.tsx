import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import LandingPage from '@/features/auth/pages/LandingPage'
import { I18nProvider } from '@/i18n/I18nProvider'

function show() {
  return render(
    <I18nProvider>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('LandingPage', () => {
  beforeEach(() => {
    window.localStorage.setItem('rk_locale', 'es')
  })

  it('shows a described capture of the Altar in the current language', () => {
    show()
    expect(screen.getByRole('img', { name: /Altar/ })).toHaveAttribute(
      'src',
      '/landing/altar-es-desktop.jpg',
    )
  })

  it('switches the capture with the language', () => {
    window.localStorage.setItem('rk_locale', 'en')
    show()
    expect(screen.getByRole('img', { name: /Altar/ })).toHaveAttribute(
      'src',
      '/landing/altar-en-desktop.jpg',
    )
  })

  it('does not repeat the hero headline at the end', () => {
    show()
    expect(
      screen.getAllByRole('heading', { name: /La disciplina no se promete/ }),
    ).toHaveLength(1)
  })

  it('sends new visitors to sign up and the rest to log in', () => {
    show()
    const targets = (name: string) =>
      screen
        .getAllByRole('link', { name })
        .map((link) => link.getAttribute('href'))
    expect(targets('Crear mi cuenta')).toEqual([
      '/login?mode=signup',
      '/login?mode=signup',
    ])
    expect(targets('Entrar')).toEqual(['/login', '/login'])
  })

  it('labels the mock data as examples and draws no fake buttons', () => {
    const { container } = show()
    expect(screen.getAllByText('Ejemplo')).toHaveLength(5)
    expect(container.textContent).not.toMatch(/Comprar|Usar/)
  })

  it('says what the app is and what it takes to start', () => {
    show()
    expect(screen.getByText(/Una app para crear hábitos/)).toBeInTheDocument()
    expect(screen.getByText(/^Gratis\./)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Elige un hábito pequeño' }),
    ).toBeInTheDocument()
  })

  it('shows example rewards that add up, streak bonus included', () => {
    const { container } = show()
    const text = container.textContent ?? ''
    const rewards = [...container.querySelectorAll('li .tabular-nums')]
      .map((node) => node.textContent ?? '')
      .filter((value) => value.startsWith('+'))
    expect(rewards).toEqual(['+10', '+10', '+25'])
    expect(text).toContain(
      '+40 esencia hoy: 20 de los rituales y 20 por seguir la racha',
    )
  })

  it('answers who can see what, administrators included', () => {
    show()
    expect(screen.getByText('¿Quién ve lo que hago?')).toBeInTheDocument()
    const answer = screen.getByText(/Quien administra la app puede acceder/)
    for (const visible of ['usuario', 'esencia', 'mejor racha', 'publiques'])
      expect(answer).toHaveTextContent(visible)
    expect(answer).toHaveTextContent(
      'Los nombres de tus rituales, tu historial y tus objetivos no se muestran',
    )
  })

  it('states the real limits of a missed day and of the potion', () => {
    show()
    const answer = screen.getByText(/^Puedes marcar lo de ayer hasta/)
    expect(answer).toHaveTextContent('uno semanal, solo si pasa una semana')
    expect(answer).toHaveTextContent('usada al día siguiente del fallo')
    expect(
      screen.getByText(/un ritual diario que hiciste anteayer, úsala hoy/),
    ).toBeInTheDocument()
  })

  it('names the author and links to the code', () => {
    show()
    expect(screen.getByText('Hecho por Rubén Torres')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Código en GitHub' }),
    ).toHaveAttribute('href', 'https://github.com/n3brrr/RitualKiller')
  })

  it('draws an example history that gets steadier towards the end', () => {
    const { container } = show()
    const cells = [...container.querySelectorAll('.aspect-square')]
    const filled = (part: Element[]) =>
      part.filter((cell) => !cell.classList.contains('bg-zinc-900')).length
    expect(filled(cells.slice(-14))).toBeGreaterThan(filled(cells.slice(0, 14)))
  })
})
