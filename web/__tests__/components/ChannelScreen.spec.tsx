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

beforeEach(() => vi.clearAllMocks())

describe('ChannelScreen', () => {
  test('shows the channel, the connection and every panel', () => {
    render(<ChannelScreen state={makeState({ channel: 'ops' })} />)
    expect(screen.getByTestId('channel-name')).toHaveTextContent('ops')
    expect(screen.getByTestId('connection-status')).toHaveTextContent('Online')
    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
    expect(screen.getByTestId('talk-button')).toBeInTheDocument()
    expect(screen.getByTestId('invite-button')).toBeInTheDocument()
    expect(screen.getByTestId('catch-up')).toBeInTheDocument()
    expect(screen.getByTestId('log')).toBeInTheDocument()
    expect(screen.getByTestId('status-line')).toHaveTextContent('Channel clear')
  })

  test.each([
    [ConnectionStatus.CONNECTING, 'Connecting'],
    [ConnectionStatus.RECONNECTING, 'Reconnecting'],
  ])('labels the %s connection', (connection, label) => {
    render(<ChannelScreen state={makeState({ connection })} />)
    expect(screen.getByTestId('connection-status')).toHaveTextContent(label)
    expect(screen.getByTestId('connection-status')).toHaveAttribute('data-state', connection)
  })

  test('lists the members, marking me and whoever is talking', () => {
    render(<ChannelScreen state={makeState({ floor: makeFloor() })} />)
    const members = screen.getAllByTestId('member')
    expect(members).toHaveLength(2)
    expect(members[0]).toHaveTextContent('Aliceyou')
    expect(members[0]).not.toHaveAttribute('data-talking')
    expect(members[1]).toHaveTextContent('Bob')
    expect(members[1]).toHaveAttribute('data-talking', 'true')
    expect(screen.getByText('On channel · 2')).toBeInTheDocument()
    expect(screen.getByTestId('status-line')).toHaveTextContent('Bob is talking')
  })

  test('flags the status line when it is showing a notice', () => {
    const { rerender } = render(<ChannelScreen state={makeState()} />)
    expect(screen.getByTestId('status-line')).not.toHaveAttribute('data-alert')

    rerender(<ChannelScreen state={makeState({ notice: 'Time limit reached' })} />)
    expect(screen.getByTestId('status-line')).toHaveTextContent('Time limit reached')
    expect(screen.getByTestId('status-line')).toHaveAttribute('data-alert', 'true')
  })

  test('Leave leaves the channel', async () => {
    const user = userEvent.setup()
    render(<ChannelScreen state={makeState()} />)
    await user.click(screen.getByTestId('leave-button'))
    expect(store.leave).toHaveBeenCalledTimes(1)
  })
})
