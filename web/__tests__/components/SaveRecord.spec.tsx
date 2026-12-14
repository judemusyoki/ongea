import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { makeState, makeTransmission } from '../helpers/makeState'

vi.mock('@/lib/downloadText', () => ({ downloadText: vi.fn() }))

import SaveRecord from '@/components/SaveRecord'
import { downloadText } from '@/lib/downloadText'
import { getRecordName } from '@/lib/getRecordName'
import { SummaryStatus } from '@/constants/SummaryStatus'

const log = [makeTransmission({ id: 'a', transcript: 'gate two is clear' })]
const done = { status: SummaryStatus.DONE, text: 'Gate two is clear.', count: 1, error: null }
const name = () => getRecordName('ops', Date.now())

beforeEach(() => {
  document.title = 'Ongea Sasa'
  // jsdom has no print dialog.
  window.print = vi.fn()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('SaveRecord', () => {
  test('has nothing to save until something has been said', () => {
    render(<SaveRecord state={makeState()} briefSince={null} />)
    expect(screen.getByTestId('save-pdf')).toBeDisabled()
    expect(screen.getByTestId('save-text')).toBeDisabled()
  })

  test('keeps the printout off the page until it is wanted', () => {
    render(<SaveRecord state={makeState({ log })} briefSince={null} />)
    expect(screen.queryByTestId('printout')).not.toBeInTheDocument()
  })

  test('prints the conversation under the name the PDF should have', async () => {
    const user = userEvent.setup()
    let titleInDialog = ''
    let printoutInDialog = false
    vi.mocked(window.print).mockImplementation(() => {
      titleInDialog = document.title
      printoutInDialog = Boolean(document.querySelector('.printout'))
    })
    render(<SaveRecord state={makeState({ log, summary: done })} briefSince={null} />)

    await user.click(screen.getByTestId('save-pdf'))

    expect(window.print).toHaveBeenCalledTimes(1)
    expect(titleInDialog).toBe(name())
    expect(printoutInDialog).toBe(true)
    // Beside the app, not inside it, so the app can be left off the paper.
    expect(screen.getByTestId('printout').parentElement).toBe(document.body)
    expect(screen.getByTestId('printout-summary')).toHaveTextContent('Gate two is clear.')
  })

  test('gives the page its title back when the print dialog closes', async () => {
    const user = userEvent.setup()
    render(<SaveRecord state={makeState({ log })} briefSince={null} />)

    await user.click(screen.getByTestId('save-pdf'))
    expect(document.title).toBe(name())

    act(() => {
      window.dispatchEvent(new Event('afterprint'))
    })
    expect(document.title).toBe('Ongea Sasa')
  })

  test("builds the printout for the browser's own Print as well", () => {
    render(<SaveRecord state={makeState({ log })} briefSince={null} />)

    act(() => {
      window.dispatchEvent(new Event('beforeprint'))
    })

    expect(screen.getByTestId('printout')).toBeInTheDocument()
    expect(document.title).toBe('Ongea Sasa')
  })

  test('saves the conversation as a text file and says where it went', async () => {
    const user = userEvent.setup()
    const since = log[0]!.startedAt - 1
    render(<SaveRecord state={makeState({ log, summary: done })} briefSince={since} />)

    await user.click(screen.getByTestId('save-text'))

    expect(downloadText).toHaveBeenCalledTimes(1)
    const [fileName, text] = vi.mocked(downloadText).mock.calls[0]!
    expect(fileName).toBe(`${name()}.txt`)
    expect(text).toContain('Summary since ')
    expect(text).toContain('Bob (3 s): gate two is clear')
    expect(screen.getByTestId('save-status')).toHaveTextContent(`Saved as ${name()}.txt`)
  })
})
