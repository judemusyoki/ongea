import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { makeState } from './helpers/makeState'

const mocks = vi.hoisted(() => ({ useOngea: vi.fn() }))

vi.mock('@/hooks/useOngea', () => ({ useOngea: mocks.useOngea }))
vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('./helpers/mockStore')
  return { store: createMockStore() }
})

import App from '@/App'
import { createInitialState } from '@/lib/createInitialState'
import { Theme } from '@/constants/Theme'

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.restoreAllMocks())

describe('App', () => {
  test('shows the join screen before joining', () => {
    mocks.useOngea.mockReturnValue(createInitialState())
    render(<App />)
    expect(screen.getByTestId('join-screen')).toBeInTheDocument()
    expect(screen.queryByTestId('channel-screen')).not.toBeInTheDocument()
  })

  test('passes a join error to the join screen', () => {
    mocks.useOngea.mockReturnValue({ ...createInitialState(), joinError: 'Channel is full.' })
    render(<App />)
    expect(screen.getByTestId('join-error')).toHaveTextContent('Channel is full.')
  })

  test('puts the background net behind both screens', () => {
    mocks.useOngea.mockReturnValue(createInitialState())
    const { rerender } = render(<App />)
    expect(screen.getByTestId('mesh')).toBeInTheDocument()

    mocks.useOngea.mockReturnValue(makeState())
    rerender(<App />)
    expect(screen.getByTestId('mesh')).toBeInTheDocument()
  })

  test("shows the store's theme in the switch on both screens", () => {
    mocks.useOngea.mockReturnValue({ ...createInitialState(), theme: Theme.RETRO })
    const { rerender } = render(<App />)
    expect(screen.getByTestId('theme-retro')).toHaveAttribute('aria-pressed', 'true')

    mocks.useOngea.mockReturnValue(makeState({ theme: Theme.LIGHT }))
    rerender(<App />)
    expect(screen.getByTestId('theme-light')).toHaveAttribute('aria-pressed', 'true')
  })

  test('buttons on either screen fill with ink from where the pointer comes in', async () => {
    const user = userEvent.setup()
    mocks.useOngea.mockReturnValue(createInitialState())
    // jsdom has no layout, so every element is given a box to be inside of.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 120, 44))
    const { rerender } = render(<App />)
    await user.pointer({
      target: screen.getByTestId('join-submit'),
      coords: { clientX: 12, clientY: 8 },
    })
    expect(screen.getByTestId('join-submit').style.getPropertyValue('--wash-x')).toBe('12px')

    mocks.useOngea.mockReturnValue(makeState())
    rerender(<App />)
    await user.pointer({
      target: screen.getByTestId('leave-button'),
      coords: { clientX: 7, clientY: 3 },
    })
    expect(screen.getByTestId('leave-button').style.getPropertyValue('--wash-y')).toBe('3px')
  })

  test('tells a screen reader which channel I arrived on, and nothing before that', () => {
    mocks.useOngea.mockReturnValue(createInitialState())
    const { rerender } = render(<App />)
    const arrival = screen.getByTestId('arrival')
    expect(arrival).toHaveAttribute('aria-live', 'polite')
    expect(arrival).toBeEmptyDOMElement()

    mocks.useOngea.mockReturnValue(makeState({ channel: 'ops' }))
    rerender(<App />)
    // The same element as before joining: only a region already on the page is read out.
    expect(screen.getByTestId('arrival')).toBe(arrival)
    expect(arrival).toHaveTextContent('On channel ops.')
  })

  test('tells a screen reader what was said while I was away', () => {
    mocks.useOngea.mockReturnValue(
      makeState({ missed: { since: 1_700_000_000_000, count: 3 }, summariesEnabled: true }),
    )
    render(<App />)
    expect(screen.getByTestId('arrival')).toHaveTextContent(
      'On channel ops. 3 transmissions while you were away. The Catch me up button is in the conversation.',
    )
  })

  test('shows the channel screen once joined', () => {
    mocks.useOngea.mockReturnValue(makeState({ channel: 'ops' }))
    render(<App />)
    expect(screen.getByTestId('channel-screen')).toBeInTheDocument()
    expect(screen.getByTestId('channel-name')).toHaveTextContent('ops')
  })
})
