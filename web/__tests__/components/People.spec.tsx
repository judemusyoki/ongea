import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'

// jsdom has no layout, so the spec says how many places the crowded row has.
const mocks = vi.hoisted(() => ({ places: Infinity, usePlaces: vi.fn() }))

vi.mock('@/hooks/usePlaces', () => ({
  usePlaces: (crowded: boolean, theme: string) => {
    mocks.usePlaces(crowded, theme)
    return { list: { current: null }, places: crowded ? mocks.places : Infinity }
  },
}))

import People from '@/components/People'
import { TalkPhase } from '@/constants/TalkPhase'
import { Theme } from '@/constants/Theme'

const ALICE = { id: 'alice-id', name: 'Alice' }
const BOB = { id: 'bob-id', name: 'Bob' }
const CAROL = { id: 'carol-id', name: 'carol' }

/** Me (Alice) and this many others, named P1, P2… */
const withOthers = (count: number) => [
  ALICE,
  ...Array.from({ length: count }, (_, index) => ({
    id: `id-${index + 1}`,
    name: `P${index + 1}`,
  })),
]

const names = () =>
  screen.getAllByTestId('person').map((person) => person.querySelector('.person-name')?.textContent)

beforeEach(() => {
  mocks.places = Infinity
  mocks.usePlaces.mockClear()
})

describe('People', () => {
  describe('a few people', () => {
    test('counts everyone on the channel but lists only the others', () => {
      render(<People state={makeState({ members: [ALICE, BOB, CAROL] })} />)
      expect(screen.getByTestId('people-count')).toHaveTextContent('On channel · 3')
      expect(names()).toEqual(['Bob', 'carol'])
      expect(screen.queryByTestId('alone-hint')).not.toBeInTheDocument()
    })

    test('stands for each person with their initial, hidden from screen readers', () => {
      render(<People state={makeState({ members: [ALICE, CAROL] })} />)
      const badge = within(screen.getByTestId('person')).getByText('C')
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
      expect(within(bob!).getByTestId('bars')).toBeInTheDocument()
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

    test('three others is still roomy: no crowd, no way into a full list', () => {
      render(<People state={makeState({ members: withOthers(3) })} />)
      expect(screen.getByTestId('people')).not.toHaveAttribute('data-crowd')
      expect(screen.getByTestId('people-count').tagName).toBe('SPAN')
      expect(screen.queryByTestId('more-people')).not.toBeInTheDocument()
      expect(mocks.usePlaces).toHaveBeenLastCalledWith(false, Theme.DARK)
    })
  })

  describe('a crowd', () => {
    test('four others is a crowd', () => {
      render(<People state={makeState({ members: withOthers(4), theme: Theme.BASIC })} />)
      expect(screen.getByTestId('people')).toHaveAttribute('data-crowd', 'true')
      expect(screen.getByTestId('people-count')).toHaveTextContent('On channel · 5 See all')
      expect(mocks.usePlaces).toHaveBeenLastCalledWith(true, Theme.BASIC)
    })

    test('shows everyone while there is room for them', () => {
      mocks.places = 10
      render(<People state={makeState({ members: withOthers(10) })} />)
      expect(screen.getAllByTestId('person')).toHaveLength(10)
      expect(screen.queryByTestId('more-people')).not.toBeInTheDocument()
    })

    test('ends the row in "+N" when there is not', () => {
      mocks.places = 5
      render(<People state={makeState({ members: withOthers(10) })} />)
      expect(names()).toEqual(['P1', 'P2', 'P3', 'P4'])
      expect(screen.getByTestId('more-people')).toHaveTextContent('+6more')
      expect(
        screen.getByRole('button', { name: '6 more people. Show everyone on the channel.' }),
      ).toBe(screen.getByTestId('more-people'))
    })

    test('whoever is talking is never hidden behind "+N"', () => {
      mocks.places = 5
      const floor = makeFloor({ holder: { id: 'id-9', name: 'P9' } })
      render(<People state={makeState({ members: withOthers(10), floor })} />)
      expect(names()).toEqual(['P1', 'P2', 'P3', 'P9'])
      expect(screen.getAllByTestId('person')[3]).toHaveAttribute('data-talking', 'true')
      expect(screen.getByTestId('more-people')).toHaveTextContent('+6')
    })

    test('the row goes back as it was when they stop', () => {
      mocks.places = 5
      const floor = makeFloor({ holder: { id: 'id-9', name: 'P9' } })
      const { rerender } = render(<People state={makeState({ members: withOthers(10), floor })} />)
      rerender(<People state={makeState({ members: withOthers(10) })} />)
      expect(names()).toEqual(['P1', 'P2', 'P3', 'P4'])
    })
  })

  describe('the full list', () => {
    test('is shut to begin with', () => {
      render(<People state={makeState({ members: withOthers(10) })} />)
      expect(screen.getByTestId('roster')).not.toHaveAttribute('open')
    })

    test('"+N" opens it, with everyone in it', async () => {
      const user = userEvent.setup()
      mocks.places = 5
      render(<People state={makeState({ members: withOthers(10) })} />)

      await user.click(screen.getByTestId('more-people'))
      expect(screen.getByTestId('roster')).toHaveAttribute('open')
      expect(screen.getAllByTestId('roster-person')).toHaveLength(11)
      expect(screen.getAllByTestId('roster-person')[0]).toHaveTextContent('Alice (you)')
      expect(screen.getByTestId('roster-count')).toHaveTextContent('11')
    })

    test('the head count opens it too, and Close shuts it', async () => {
      const user = userEvent.setup()
      render(<People state={makeState({ members: withOthers(4) })} />)

      await user.click(screen.getByTestId('people-count'))
      expect(screen.getByTestId('roster')).toHaveAttribute('open')

      await user.click(screen.getByTestId('roster-close'))
      expect(screen.getByTestId('roster')).not.toHaveAttribute('open')

      await user.click(screen.getByTestId('people-count'))
      expect(screen.getByTestId('roster'), 'it opens a second time').toHaveAttribute('open')
    })

    test('shows who is talking and that the rest hear me', async () => {
      const user = userEvent.setup()
      const floor = makeFloor({ mine: true, holder: ALICE })
      render(<People state={makeState({ members: withOthers(4), talk: TalkPhase.LIVE, floor })} />)
      await user.click(screen.getByTestId('people-count'))

      const [me, first] = screen.getAllByTestId('roster-person')
      expect(me).toHaveAttribute('data-talking', 'true')
      expect(within(me!).getByTestId('roster-note')).toHaveTextContent('on air')
      expect(within(first!).getByTestId('roster-note')).toHaveTextContent('hears you')
    })
  })
})
