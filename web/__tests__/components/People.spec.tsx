import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'

import People from '@/components/People'
import { TalkPhase } from '@/constants/TalkPhase'

const ALICE = { id: 'alice-id', name: 'Alice' }
const BOB = { id: 'bob-id', name: 'Bob' }
const CAROL = { id: 'carol-id', name: 'carol' }

describe('People', () => {
  test('counts everyone on the channel but lists only the others', () => {
    render(<People state={makeState({ members: [ALICE, BOB, CAROL] })} />)
    expect(screen.getByTestId('people-count')).toHaveTextContent('On channel · 3')

    const people = screen.getAllByTestId('person')
    expect(people).toHaveLength(2)
    expect(people[0]).toHaveTextContent('Bob')
    expect(people[1]).toHaveTextContent('carol')
    expect(screen.queryByText('Alice')).not.toBeInTheDocument()
    expect(screen.queryByTestId('alone-hint')).not.toBeInTheDocument()
  })

  test('stands for each person with their initial, hidden from screen readers', () => {
    render(<People state={makeState({ members: [ALICE, CAROL] })} />)
    const badge = screen.getByText('C')
    expect(badge).toHaveAttribute('aria-hidden', 'true')
    // The background net ends its line to each listener on this element.
    expect(badge).toHaveAttribute('data-node')
  })

  test('says so when nobody else is here', () => {
    render(<People state={makeState({ members: [ALICE] })} />)
    expect(screen.getByTestId('people-count')).toHaveTextContent('On channel · 1')
    expect(screen.getByTestId('alone-hint')).toHaveTextContent('Nobody else is here yet.')
    expect(screen.queryByTestId('person')).not.toBeInTheDocument()
  })

  test('everyone is listening while the channel is clear', () => {
    render(<People state={makeState({ members: [ALICE, BOB, CAROL] })} />)
    for (const person of screen.getAllByTestId('person')) {
      expect(person).not.toHaveAttribute('data-talking')
      expect(within(person).getByTestId('person-note')).toHaveTextContent('listening')
    }
  })

  test('marks whoever is talking', () => {
    render(<People state={makeState({ members: [ALICE, BOB, CAROL], floor: makeFloor() })} />)
    const [bob, carol] = screen.getAllByTestId('person')
    expect(bob).toHaveAttribute('data-talking', 'true')
    expect(within(bob!).getByTestId('person-note')).toHaveTextContent('talking')
    expect(carol).not.toHaveAttribute('data-talking')
    expect(within(carol!).getByTestId('person-note')).toHaveTextContent('listening')
  })

  test('says the others hear me while I am on air', () => {
    const floor = makeFloor({ mine: true, holder: ALICE })
    render(<People state={makeState({ talk: TalkPhase.LIVE, floor })} />)
    const bob = screen.getByTestId('person')
    expect(bob).not.toHaveAttribute('data-talking')
    expect(within(bob).getByTestId('person-note')).toHaveTextContent('hears you')
  })
})
