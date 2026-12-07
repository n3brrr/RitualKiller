import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProgressBar } from '@/components/ui/ProgressBar'

describe('ProgressBar', () => {
  it('fills by scaling, so the animation never reflows the page', () => {
    render(<ProgressBar label="Progress" value={1} max={4} />)
    const fill = screen.getByRole('progressbar').firstElementChild
    expect(fill).toHaveStyle({ transform: 'scaleX(0.25)' })
    expect(fill).toHaveClass('origin-left', 'transition-transform')
  })
})
