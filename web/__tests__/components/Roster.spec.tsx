import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, test, vi } from 'vitest'

import Roster from '@/components/Roster'

const ALICE = { id: 'alice-id', name: 'Alice' }
const BOB = { id: 'bob-id', name: 'Bob' }
const CAROL = { id: 'carol-id', name: 'carol of the night shift' }

const setup = (patch: Partial<ComponentProps<typeof Roster>> = {}) => {
  const onClose = vi.fn()
  const props = {
    open: true,
    // The server lists people in the order they joined, so I am not always first.
    members: [BOB, ALICE, CAROL],
    userId: ALICE.id,
    talkerId: undefined,
    onAir: false,
    onClose,
    ...patch,
  }
  const view = render(<Roster {...props} />)
  return { onClose, props, ...view }
}

const rows = () => screen.getAllByTestId('roster-person')

describe('Roster', () => {
  test('opens as a dialog named for what it lists', () => {
    setup()
    expect(screen.getByTestId('roster')).toHaveAttribute('open')
    expect(screen.getByRole('dialog', { name: 'On channel' })).toBe(screen.getByTestId('roster'))
    expect(screen.getByTestId('roster-count')).toHaveTextContent('3')
  })

  test('stays shut until asked to open, then shuts again', () => {
    const { rerender, props } = setup({ open: false })
    expect(screen.getByTestId('roster')).not.toHaveAttribute('open')

    rerender(<Roster {...props} open />)
    expect(screen.getByTestId('roster')).toHaveAttribute('open')

    rerender(<Roster {...props} open={false} />)
    expect(screen.getByTestId('roster')).not.toHaveAttribute('open')
  })

  test('lists everyone with names in full, me first and marked', () => {
    setup()
    expect(
      rows().map((row) => within(row).getByText(/./, { selector: '.roster-name' }).textContent),
    ).toEqual(['Alice (you)', 'Bob', 'carol of the night shift'])
    expect(within(rows()[2]!).getByText('C')).toHaveAttribute('aria-hidden', 'true')
  })

  test('says the others are listening, and nothing about me', () => {
    setup()
    expect(within(rows()[0]!).getByTestId('roster-note')).toHaveTextContent('')
    expect(within(rows()[1]!).getByTestId('roster-note')).toHaveTextContent('listening')
    expect(rows()[1]).not.toHaveAttribute('data-talking')
    expect(screen.queryByTestId('bars')).not.toBeInTheDocument()
  })

  test('marks whoever is talking', () => {
    setup({ talkerId: CAROL.id })
    expect(rows()[2]).toHaveAttribute('data-talking', 'true')
    expect(within(rows()[2]!).getByTestId('roster-note')).toHaveTextContent('talking')
    expect(within(rows()[2]!).getByTestId('bars')).toBeInTheDocument()
    expect(within(rows()[1]!).getByTestId('roster-note')).toHaveTextContent('listening')
  })

  test('says I am on air and the others hear me while I talk', () => {
    setup({ talkerId: ALICE.id, onAir: true })
    expect(rows()[0]).toHaveAttribute('data-talking', 'true')
    expect(within(rows()[0]!).getByTestId('roster-note')).toHaveTextContent('on air')
    expect(within(rows()[1]!).getByTestId('roster-note')).toHaveTextContent('hears you')
  })

  test('Close asks to close', async () => {
    const user = userEvent.setup()
    const { onClose } = setup()
    await user.click(screen.getByTestId('roster-close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('a click on the dimmed area outside the card asks to close', async () => {
    const user = userEvent.setup()
    const { onClose } = setup()
    // The backdrop belongs to the dialog element, so a click on it lands on the dialog itself.
    await user.click(screen.getByTestId('roster'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('a click inside the card does not', async () => {
    const user = userEvent.setup()
    const { onClose } = setup()
    await user.click(screen.getByText('Bob'))
    await user.click(screen.getByTestId('roster-count'))
    expect(onClose).not.toHaveBeenCalled()
  })

  test('being closed by the browser (Escape) is passed on', () => {
    const { onClose } = setup()
    // jsdom's dialog does not react to Escape; the browser closes it and sends this event.
    fireEvent(screen.getByTestId('roster'), new Event('close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('works without me in the list, as before the server has said who I am', () => {
    setup({ userId: null })
    expect(rows().map((row) => row.textContent)).toEqual([
      'BBoblistening',
      'AAlicelistening',
      'Ccarol of the night shiftlistening',
    ])
  })
})
