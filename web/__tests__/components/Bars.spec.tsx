import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import Bars from '@/components/Bars'

describe('Bars', () => {
  test('is three bars that screen readers skip', () => {
    render(<Bars />)
    const bars = screen.getByTestId('bars')
    expect(bars).toHaveAttribute('aria-hidden', 'true')
    expect(bars.children).toHaveLength(3)
  })
})
