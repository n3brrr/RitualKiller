import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Alert } from '../Alert'
import { Button } from '../Button'
import { Card } from '../Card'
import { IconButton } from '../IconButton'
import { Input } from '../Input'
import { PageHeader } from '../PageHeader'

describe('ui primitives', () => {
  it('renders a button that does not submit by default', () => {
    render(<Button>Guardar</Button>)
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute(
      'type',
      'button',
    )
  })

  it('lets a form button submit', () => {
    render(<Button type="submit">Guardar</Button>)
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit')
  })

  it('names an icon button through its label', () => {
    render(
      <IconButton label="Editar">
        <svg aria-hidden="true" />
      </IconButton>,
    )
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
  })

  it('announces error alerts assertively and the rest politely', () => {
    const { rerender } = render(<Alert tone="error">Fallo</Alert>)
    expect(screen.getByRole('alert')).toHaveTextContent('Fallo')
    rerender(<Alert tone="success">Hecho</Alert>)
    expect(screen.getByRole('status')).toHaveTextContent('Hecho')
    rerender(<Alert tone="info">Aviso</Alert>)
    expect(screen.getByRole('status')).toHaveTextContent('Aviso')
  })

  it('exposes the page title as the level 1 heading', () => {
    render(<PageHeader title="Rituales" subtitle="2 pendientes" />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Rituales' }),
    ).toBeInTheDocument()
    expect(screen.getByText('2 pendientes')).toBeInTheDocument()
  })

  it('keeps the element, the attributes and extra classes', () => {
    render(
      <>
        <Card as="section" aria-label="Resumen" className="space-y-2">
          x
        </Card>
        <Input aria-label="Nombre" className="pr-12" />
      </>,
    )
    expect(screen.getByRole('region', { name: 'Resumen' })).toHaveClass(
      'space-y-2',
    )
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveClass('pr-12')
  })
})
