import { describe, expect, it } from 'vitest'
import { formatNumber } from '../format'

describe('formatNumber', () => {
  it('groups four-digit numbers in both languages', () => {
    expect(formatNumber(1850, 'es')).toBe('1.850')
    expect(formatNumber(1850, 'en')).toBe('1,850')
    expect(formatNumber(50000, 'es')).toBe('50.000')
    expect(formatNumber(0, 'es')).toBe('0')
  })
})
