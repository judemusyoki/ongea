import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import ChannelScreen from '@/components/ChannelScreen'
import { store } from '@/store/store'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkPhase } from '@/constants/TalkPhase'
import { Theme } from '@/constants/Theme'

beforeEach(() => vi.clearAllMocks())

describe('ChannelScreen', () => {
  test('shows the channel, the connection and every part of the screen', () => {
    render(<ChannelScreen state={makeState({ channel: 'ops' })} />)
    expect(screen.getByTestId('channel-name')).toHaveTextContent('ops')
    expect(screen.getByTestId('connection-status')).toHaveTextContent('Online')
    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
    expect(screen.getByTestId('theme-switch')).toBeInTheDocument()
    expect(screen.getByTestId('invite-button')).toBeInTheDocument()
    expect(screen.getByTestId('people')).toBeInTheDocument()
    expect(screen.getByTestId('talk-button')).toBeInTheDocument()
    expect(screen.getByTestId('log')).toBeInTheDocument()
  })

  test.each([
    [ConnectionStatus.CONNECTING, 'Connecting'],
    [ConnectionStatus.RECONNECTING, 'Reconnecting'],
  ])('labels the %s connection', (connection, label) => {
    render(<ChannelScreen state={makeState({ connection })} />)
    expect(screen.getByTestId('connection-status')).toHaveTextContent(label)
    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', connection)
  })

  test('says the channel is clear and how to talk', () => {
    render(<ChannelScreen state={makeState()} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Channel clear')
    expect(screen.getByTestId('status-detail')).toHaveTextContent(
      'Hold the button to talk to everyone.',
    )
    expect(screen.getByTestId('status-detail')).not.toHaveAttribute('data-alert')
    expect(screen.getByTestId('talk-panel')).toHaveAttribute('data-mode', 'idle')
  })

  test('names whoever is talking, in the headline and in the people list', () => {
    render(<ChannelScreen state={makeState({ floor: makeFloor() })} />)
    expect(screen.getByTestId('status-headline')).toHaveTextContent('Bob is talking')
    expect(screen.getByTestId('talk-panel')).toHaveAttribute('data-mode', 'receiving')
    expect(screen.getByTestId('person')).toHaveAttribute('data-talking', 'true')
    expect(screen.getByTestId('people-count')).toHaveTextContent('On channel · 2')
  })

  test('says I am on air while I talk', () => {
    const floor = makeFloor({ mine: true, holder: { id: 'alice-id', name: 'Alice' } })
    render(<ChannelScreen state={makeState({ talk: TalkPhase.LIVE, floor })} />)
    expect(screen.getByTestId('status-headline')).toHaveTextContent('You are on air')
    expect(screen.getByTestId('talk-panel')).toHaveAttribute('data-mode', 'live')
    expect(screen.getByTestId('person-note')).toHaveTextContent('hears you')
  })

  test('flags the line under the headline when it is showing a notice', () => {
    render(<ChannelScreen state={makeState({ notice: 'Time limit reached' })} />)
    expect(screen.getByTestId('status-headline')).toHaveTextContent('Channel clear')
    expect(screen.getByTestId('status-detail')).toHaveTextContent('Time limit reached')
    expect(screen.getByTestId('status-detail')).toHaveAttribute('data-alert', 'true')
  })

  test('reads the headline to screen readers when it changes, and not the line under it', () => {
    render(<ChannelScreen state={makeState()} />)
    const headline = screen.getByTestId('status-headline')
    expect(headline).toHaveAttribute('aria-live', 'polite')
    expect(headline).toHaveAttribute('aria-atomic', 'true')
    expect(screen.getByTestId('status-detail').closest('[aria-live], [role="status"]')).toBeNull()
  })

  test('reads a notice to screen readers', () => {
    render(<ChannelScreen state={makeState({ notice: 'Time limit reached' })} />)
    const spoken = screen.getByTestId('spoken-notice')
    expect(spoken).toHaveAttribute('role', 'status')
    expect(spoken).toHaveTextContent('Time limit reached')
  })

  test('does not read out a refused press, which has its own tone', () => {
    render(<ChannelScreen state={makeState({ floor: makeFloor(), notice: 'Bob is talking' })} />)
    expect(screen.getByTestId('spoken-notice')).toBeEmptyDOMElement()
    expect(screen.getByTestId('status-detail')).toHaveTextContent('Bob has the channel')
  })

  test('puts the focus on the talk button on arriving', () => {
    render(<ChannelScreen state={makeState()} />)
    expect(screen.getByTestId('talk-button')).toHaveFocus()
  })

  test('shows the theme in use, and the switch changes it', async () => {
    const user = userEvent.setup()
    render(<ChannelScreen state={makeState({ theme: Theme.RETRO })} />)
    expect(screen.getByTestId('theme-retro')).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByTestId('theme-light'))
    expect(store.setTheme).toHaveBeenCalledWith(Theme.LIGHT)
  })

  test('Leave leaves the channel', async () => {
    const user = userEvent.setup()
    render(<ChannelScreen state={makeState()} />)
    await user.click(screen.getByTestId('leave-button'))
    expect(store.leave).toHaveBeenCalledTimes(1)
  })
})
