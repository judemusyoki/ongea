import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'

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

  test('shows the channel screen once joined', () => {
    mocks.useOngea.mockReturnValue(makeState({ channel: 'ops' }))
    render(<App />)
    expect(screen.getByTestId('channel-screen')).toBeInTheDocument()
    expect(screen.getByTestId('channel-name')).toHaveTextContent('ops')
  })
})
