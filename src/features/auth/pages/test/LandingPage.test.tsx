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

  it('draws an example history that gets steadier towards the end', () => {
    const { container } = show()
    const cells = [...container.querySelectorAll('.aspect-square')]
    const filled = (part: Element[]) =>
      part.filter((cell) => !cell.classList.contains('bg-zinc-900')).length
    expect(filled(cells.slice(-14))).toBeGreaterThan(filled(cells.slice(0, 14)))
  })
})
