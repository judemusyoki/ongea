import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import Brief from '@/components/Brief'
import type { Summary } from '@/types/state'
import { SummaryStatus } from '@/constants/SummaryStatus'

const show = (patch: Partial<Summary>) =>
  render(
    <ol>
      <Brief summary={{ status: SummaryStatus.DONE, text: '', count: 0, error: null, ...patch }} />
    </ol>,
  )

describe('Brief', () => {
  test('says it is reading while nothing has streamed in yet', () => {
    show({ status: SummaryStatus.STREAMING })
    expect(screen.getByTestId('brief')).toHaveTextContent('Brief for you')
    expect(screen.getByTestId('brief-wait')).toHaveTextContent('Reading what was said…')
    expect(screen.queryByTestId('brief-text')).not.toBeInTheDocument()
  })

  test('shows the brief as it streams', () => {
    show({ status: SummaryStatus.STREAMING, text: 'Gate two' })
    expect(screen.getByTestId('brief-text')).toHaveTextContent('Gate two')
    expect(screen.getByTestId('brief-text')).toHaveAttribute('data-streaming', 'true')
    expect(screen.queryByTestId('brief-wait')).not.toBeInTheDocument()
  })

  test('keeps the brief from screen readers while it arrives, then has it read once, whole', () => {
    const summary = { status: SummaryStatus.STREAMING, text: 'Gate two', count: 0, error: null }
    const { rerender } = render(
      <ol>
        <Brief summary={summary} />
      </ol>,
    )
    expect(screen.getByTestId('brief')).toHaveAttribute('aria-live', 'polite')
    const arriving = screen.getByTestId('brief-text')
    expect(arriving).toHaveAttribute('aria-hidden', 'true')

    rerender(
      <ol>
        <Brief summary={{ ...summary, status: SummaryStatus.DONE, text: 'Gate two is clear.' }} />
      </ol>,
    )
    const whole = screen.getByTestId('brief-text')
    expect(whole).not.toHaveAttribute('aria-hidden')
    // A new element in the live region, which is what gets it read out.
    expect(whole).not.toBe(arriving)
    expect(screen.getByTestId('brief')).toContainElement(whole)
  })

  test('keeps the finished brief', () => {
    show({ status: SummaryStatus.DONE, text: 'Gate two is clear.', count: 2 })
    expect(screen.getByTestId('brief-text')).toHaveTextContent('Gate two is clear.')
    expect(screen.getByTestId('brief-text')).not.toHaveAttribute('data-streaming')
    expect(screen.queryByTestId('brief-empty')).not.toBeInTheDocument()
  })

  test('says when there was nothing to summarise', () => {
    show({ status: SummaryStatus.DONE, text: '', count: 0 })
    expect(screen.getByTestId('brief-empty')).toHaveTextContent('Nothing transcribed to summarise.')
    expect(screen.queryByTestId('brief-text')).not.toBeInTheDocument()
  })

  test('shows a failure as an alert', () => {
    show({ status: SummaryStatus.ERROR, error: 'Could not generate a summary.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Could not generate a summary.')
  })

  test('keeps what had streamed in when it fails part way', () => {
    show({ status: SummaryStatus.ERROR, text: 'Gate two', error: 'Could not generate a summary.' })
    expect(screen.getByTestId('brief-text')).toHaveTextContent('Gate two')
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})
