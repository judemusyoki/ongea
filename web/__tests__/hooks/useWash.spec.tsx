import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { FC } from 'react'
import { describe, expect, test } from 'vitest'

import { useWash } from '@/hooks/useWash'

const Page: FC = () => {
  useWash()
  return (
    <>
      <button className='chip' data-testid='chip'>
        Copy <span data-testid='word'>invite </span>link
      </button>
      <button className='primary' data-testid='primary'>
        Join channel
      </button>
      <button className='link' data-testid='link'>
        Dismiss
      </button>
      <p data-testid='elsewhere'>Elsewhere</p>
    </>
  )
}

/** Renders the page and gives every button a 120 × 44 box at (100, 40), which jsdom cannot work out. */
const setup = () => {
  const view = render(<Page />)
  for (const button of screen.getAllByRole('button')) {
    button.getBoundingClientRect = () => new DOMRect(100, 40, 120, 44)
  }
  return view
}

const origin = (testId: string) => {
  const { style } = screen.getByTestId(testId)
  return [style.getPropertyValue('--wash-x'), style.getPropertyValue('--wash-y')]
}

describe('useWash', () => {
  test('the ink starts where the pointer comes onto a button', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 105, clientY: 60 },
    })
    expect(origin('chip')).toEqual(['5px', '20px'])
    expect(origin('primary'), 'only the button under the pointer').toEqual(['', ''])
  })

  test('works for the main button too', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('primary'),
      coords: { clientX: 160, clientY: 84 },
    })
    expect(origin('primary')).toEqual(['60px', '44px'])
  })

  test('coming in over the label counts as coming onto the button', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('word'),
      coords: { clientX: 150, clientY: 62 },
    })
    expect(origin('chip')).toEqual(['50px', '22px'])
  })

  test('moving about inside the button leaves the origin where it was', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 105, clientY: 60 },
    })
    await user.pointer({
      target: screen.getByTestId('word'),
      coords: { clientX: 150, clientY: 62 },
    })
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 200, clientY: 70 },
    })
    expect(origin('chip')).toEqual(['5px', '20px'])
  })

  test('the ink drains towards where the pointer leaves', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 105, clientY: 60 },
    })
    await user.pointer({
      target: screen.getByTestId('elsewhere'),
      coords: { clientX: 222, clientY: 50 },
    })
    expect(origin('chip')).toEqual(['120px', '10px'])
  })

  test('going straight from one button to the next drains one and starts the other', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 105, clientY: 60 },
    })
    await user.pointer({
      target: screen.getByTestId('primary'),
      coords: { clientX: 218, clientY: 44 },
    })
    expect(origin('chip')).toEqual(['118px', '4px'])
    expect(origin('primary')).toEqual(['118px', '4px'])
  })

  test('coming back onto a button starts its ink from the new place', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 105, clientY: 60 },
    })
    await user.pointer({
      target: screen.getByTestId('elsewhere'),
      coords: { clientX: 222, clientY: 50 },
    })
    await user.pointer({
      target: screen.getByTestId('chip'),
      coords: { clientX: 160, clientY: 41 },
    })
    expect(origin('chip')).toEqual(['60px', '1px'])
  })

  test('other buttons and the rest of the page are left alone', async () => {
    const user = userEvent.setup()
    setup()
    await user.pointer({
      target: screen.getByTestId('link'),
      coords: { clientX: 150, clientY: 60 },
    })
    await user.pointer({
      target: screen.getByTestId('elsewhere'),
      coords: { clientX: 10, clientY: 10 },
    })
    expect(origin('link')).toEqual(['', ''])
    expect(screen.getByTestId('elsewhere').style.getPropertyValue('--wash-x')).toBe('')
  })

  test('stops listening once removed', async () => {
    const user = userEvent.setup()
    const { unmount } = setup()
    const chip = screen.getByTestId('chip')
    document.body.append(chip.cloneNode(true))
    unmount()

    const left = document.body.querySelector<HTMLElement>('.chip')!
    await user.pointer({ target: left, coords: { clientX: 105, clientY: 60 } })
    expect(left.style.getPropertyValue('--wash-x')).toBe('')
    left.remove()
  })
})
