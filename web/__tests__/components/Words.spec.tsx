import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'

import Words from '@/components/Words'
import { Language } from '@ongea/shared/constants/Language'

describe('Words', () => {
  test('shows the words as spoken when there is no translation', () => {
    render(<Words spoken='gate two is clear' translated={undefined} language={Language.DANISH} />)
    expect(screen.getByTestId('words')).toHaveTextContent('gate two is clear')
    expect(screen.getByTestId('words')).not.toHaveAttribute('data-translated')
    expect(screen.queryByTestId('words-toggle')).not.toBeInTheDocument()
  })

  test('shows the words as spoken when no reading language is chosen', () => {
    render(<Words spoken='gate two is clear' translated='Port to er fri.' language={null} />)
    expect(screen.getByTestId('words')).toHaveTextContent('gate two is clear')
    expect(screen.queryByTestId('words-toggle')).not.toBeInTheDocument()
  })

  test('shows the translation, marked with its language', () => {
    render(
      <Words spoken='gate two is clear' translated='Port to er fri.' language={Language.DANISH} />,
    )
    const words = screen.getByTestId('words')
    expect(words).toHaveTextContent('Port to er fri.')
    expect(words).toHaveAttribute('lang', 'da')
    expect(words).toHaveAttribute('data-translated', 'true')
    expect(screen.queryByTestId('words-spoken')).not.toBeInTheDocument()
    expect(screen.getByTestId('words-toggle')).toHaveTextContent('Translated · show original')
    expect(screen.getByTestId('words-toggle')).toHaveAttribute('aria-expanded', 'false')
  })

  test('the original is one click away, and can be hidden again', async () => {
    const user = userEvent.setup()
    render(
      <Words spoken='gate two is clear' translated='Port to er fri.' language={Language.DANISH} />,
    )

    await user.click(screen.getByTestId('words-toggle'))
    expect(screen.getByTestId('words-spoken')).toHaveTextContent('gate two is clear')
    expect(screen.getByTestId('words'), 'the translation stays').toHaveTextContent(
      'Port to er fri.',
    )
    expect(screen.getByTestId('words-toggle')).toHaveTextContent('Hide original')
    expect(screen.getByTestId('words-toggle')).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByTestId('words-toggle'))
    expect(screen.queryByTestId('words-spoken')).not.toBeInTheDocument()
  })

  test('says nothing about translation when the speaker already used my language', () => {
    render(
      <Words spoken='Port to er fri.' translated=' Port to er fri. ' language={Language.DANISH} />,
    )
    expect(screen.getByTestId('words')).toHaveTextContent('Port to er fri.')
    expect(screen.getByTestId('words')).not.toHaveAttribute('data-translated')
    expect(screen.queryByTestId('words-toggle')).not.toBeInTheDocument()
  })
})
