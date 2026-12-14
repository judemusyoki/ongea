import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import TalkButton from '@/components/TalkButton'
import { store } from '@/store/store'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkPhase } from '@/constants/TalkPhase'

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.restoreAllMocks())

describe('TalkButton', () => {
  test('invites a press when the channel is clear', () => {
    render(<TalkButton state={makeState()} />)
    const button = screen.getByTestId('talk-button')
    expect(button).toHaveAttribute('data-mode', 'idle')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).toHaveAttribute('aria-disabled', 'false')
    expect(screen.getByTestId('talk-label')).toHaveTextContent('Hold to talk')
    expect(screen.getByTestId('talk-detail')).toHaveTextContent('or hold space')
  })

  test('does not mention the space bar on a touch screen', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
    render(<TalkButton state={makeState()} />)
    expect(screen.getByTestId('talk-label')).toHaveTextContent('Hold to talk')
    expect(screen.getByTestId('talk-detail')).toHaveTextContent('one at a time')
  })

  test('shows on air with the time left while I am talking', () => {
    const floor = makeFloor({ mine: true, receivedAt: Date.now() })
    render(<TalkButton state={makeState({ talk: TalkPhase.LIVE, floor, maxTalkMs: 30_000 })} />)
    expect(screen.getByTestId('talk-button')).toHaveAttribute('data-mode', 'live')
    expect(screen.getByTestId('talk-button')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('talk-label')).toHaveTextContent('On air')
    expect(screen.getByTestId('talk-detail')).toHaveTextContent('30 s left')
  })

  test('shows listening while someone else is talking', () => {
    render(<TalkButton state={makeState({ floor: makeFloor() })} />)
    expect(screen.getByTestId('talk-button')).toHaveAttribute('data-mode', 'receiving')
    expect(screen.getByTestId('talk-label')).toHaveTextContent('Listening')
    expect(screen.getByTestId('talk-button')).not.toHaveAttribute('data-refused')
  })

  test('shows a press was refused while someone else has the channel', () => {
    const state = makeState({ floor: makeFloor(), notice: 'Bob is talking' })
    render(<TalkButton state={state} />)
    expect(screen.getByTestId('talk-button')).toHaveAttribute('data-refused', 'true')
  })

  test('a notice about anything else does not mark the button refused', () => {
    render(<TalkButton state={makeState({ notice: 'Time limit reached' })} />)
    expect(screen.getByTestId('talk-button')).not.toHaveAttribute('data-refused')
  })

  test('shows calling while waiting for the floor', () => {
    render(<TalkButton state={makeState({ talk: TalkPhase.REQUESTING })} />)
    expect(screen.getByTestId('talk-label')).toHaveTextContent('Calling')
    expect(screen.getByTestId('talk-detail')).toHaveTextContent('')
  })

  test('is marked disabled when offline or without a mic', () => {
    const { rerender } = render(
      <TalkButton state={makeState({ connection: ConnectionStatus.RECONNECTING })} />,
    )
    expect(screen.getByTestId('talk-label')).toHaveTextContent('Offline')
    expect(screen.getByTestId('talk-button')).toHaveAttribute('aria-disabled', 'true')

    rerender(<TalkButton state={makeState({ micReady: false })} />)
    expect(screen.getByTestId('talk-label')).toHaveTextContent('No mic')
    expect(screen.getByTestId('talk-button')).toHaveAttribute('aria-disabled', 'true')
  })

  test('pressing and letting go of the button calls press then release', async () => {
    const user = userEvent.setup()
    render(<TalkButton state={makeState()} />)
    const button = screen.getByTestId('talk-button')

    await user.pointer({ keys: '[MouseLeft>]', target: button })
    expect(store.press).toHaveBeenCalledTimes(1)
    expect(store.release).not.toHaveBeenCalled()

    await user.pointer({ keys: '[/MouseLeft]', target: button })
    expect(store.release).toHaveBeenCalledTimes(1)
  })

  test('the space bar talks, once per hold', async () => {
    const user = userEvent.setup()
    render(<TalkButton state={makeState()} />)

    await user.keyboard('[Space>]')
    // A held key repeats, and user-event cannot mark a key press as a repeat.
    fireEvent.keyDown(window, { code: 'Space', repeat: true })
    expect(store.press).toHaveBeenCalledTimes(1)
    expect(store.release).not.toHaveBeenCalled()

    await user.keyboard('[/Space]')
    expect(store.release).toHaveBeenCalledTimes(1)
  })

  test('the space bar is left alone while typing in a field', async () => {
    const user = userEvent.setup()
    render(
      <>
        <input data-testid='field' />
        <TalkButton state={makeState()} />
      </>,
    )
    await user.click(screen.getByTestId('field'))
    await user.keyboard('a[Space]b')

    expect(store.press).not.toHaveBeenCalled()
    expect(screen.getByTestId('field')).toHaveValue('a b')
  })

  test("the space bar is left alone inside a dialog, where it presses that dialog's buttons", async () => {
    const user = userEvent.setup()
    const close = vi.fn()
    render(
      <>
        <dialog open>
          <button data-testid='close' onClick={close}>
            Close
          </button>
        </dialog>
        <TalkButton state={makeState()} />
      </>,
    )
    screen.getByTestId('close').focus()
    await user.keyboard('[Space]')

    expect(store.press).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalledTimes(1)
  })

  test('is named by its label and described by the line under it', () => {
    const { rerender } = render(<TalkButton state={makeState()} />)
    const button = screen.getByTestId('talk-button')
    expect(button).toHaveAccessibleName('Hold to talk')
    expect(button).toHaveAccessibleDescription('or hold space')

    const floor = makeFloor({ mine: true, receivedAt: Date.now() })
    rerender(<TalkButton state={makeState({ talk: TalkPhase.LIVE, floor, maxTalkMs: 30_000 })} />)
    expect(button).toHaveAccessibleName('On air')
    expect(button).toHaveAccessibleDescription('30 s left')

    rerender(<TalkButton state={makeState({ talk: TalkPhase.REQUESTING })} />)
    expect(button).toHaveAccessibleName('Calling')
    expect(button).not.toHaveAttribute('aria-describedby')
  })

  test('takes the focus when the channel screen opens', () => {
    render(<TalkButton state={makeState()} />)
    expect(screen.getByTestId('talk-button')).toHaveFocus()
  })

  test('a mouse click is one press and one release, not a second press', async () => {
    const user = userEvent.setup()
    render(<TalkButton state={makeState()} />)

    await user.click(screen.getByTestId('talk-button'))
    expect(store.press).toHaveBeenCalledTimes(1)
    expect(store.release).toHaveBeenCalledTimes(1)
  })

  test('Enter starts talking without being held', async () => {
    const user = userEvent.setup()
    render(<TalkButton state={makeState()} />)

    await user.keyboard('{Enter}')
    expect(store.press).toHaveBeenCalledTimes(1)
    expect(store.release).not.toHaveBeenCalled()
  })

  test('Enter stops talking when I am on air or still asking for the channel', async () => {
    const user = userEvent.setup()
    const floor = makeFloor({ mine: true, receivedAt: Date.now() })
    const { rerender } = render(<TalkButton state={makeState({ talk: TalkPhase.LIVE, floor })} />)

    await user.keyboard('{Enter}')
    expect(store.release).toHaveBeenCalledTimes(1)

    rerender(<TalkButton state={makeState({ talk: TalkPhase.REQUESTING })} />)
    await user.keyboard('{Enter}')
    expect(store.release).toHaveBeenCalledTimes(2)
    expect(store.press).not.toHaveBeenCalled()
  })

  test('Enter held down does not switch talking on and off', () => {
    render(<TalkButton state={makeState()} />)
    // user-event cannot mark a key press as a repeat. False means the browser's click was stopped.
    const allowed = fireEvent.keyDown(screen.getByTestId('talk-button'), {
      key: 'Enter',
      repeat: true,
    })
    expect(allowed).toBe(false)
  })

  test("a screen reader's press, which cannot be held, starts talking with its click", () => {
    render(<TalkButton state={makeState()} />)
    const button = screen.getByTestId('talk-button')

    // user-event only makes presses with a size. A screen reader's has none, and ends at once.
    fireEvent.pointerDown(button, { width: 0, height: 0 })
    fireEvent.pointerUp(button, { width: 0, height: 0 })
    expect(store.press).not.toHaveBeenCalled()
    expect(button.setPointerCapture).not.toHaveBeenCalled()

    fireEvent.click(button)
    expect(store.press).toHaveBeenCalledTimes(1)
  })

  test('the space bar on the focused talk button is a hold, with no click after it', async () => {
    const user = userEvent.setup()
    render(<TalkButton state={makeState()} />)
    expect(screen.getByTestId('talk-button')).toHaveFocus()

    await user.keyboard('[Space>]')
    expect(store.press).toHaveBeenCalledTimes(1)
    await user.keyboard('[/Space]')
    expect(store.release).toHaveBeenCalledTimes(1)
    expect(store.press).toHaveBeenCalledTimes(1)
  })

  test('the space bar presses another button it was tabbed to, and does not talk', async () => {
    const user = userEvent.setup()
    const leave = vi.fn()
    render(
      <>
        <TalkButton state={makeState()} />
        <button data-testid='leave' onClick={leave}>
          Leave
        </button>
      </>,
    )
    await user.tab()
    expect(screen.getByTestId('leave')).toHaveFocus()
    await user.keyboard('[Space]')

    expect(store.press).not.toHaveBeenCalled()
    expect(leave).toHaveBeenCalledTimes(1)
  })

  test('the space bar still talks on a button that was clicked, not tabbed to', async () => {
    const user = userEvent.setup()
    const leave = vi.fn()
    render(
      <>
        <TalkButton state={makeState()} />
        <button data-testid='leave' onClick={leave}>
          Leave
        </button>
      </>,
    )
    // Tabbing first, then a click: the click is what counts.
    await user.tab()
    await user.click(screen.getByTestId('leave'))
    expect(screen.getByTestId('leave')).toHaveFocus()
    await user.keyboard('[Space>]')

    expect(store.press).toHaveBeenCalledTimes(1)
    expect(leave).toHaveBeenCalledTimes(1)
  })

  test('says once that time is nearly up, near the end of my own turn', () => {
    const state = (secondsAgo: number, overrides = {}) =>
      makeState({
        talk: TalkPhase.LIVE,
        floor: makeFloor({ mine: true, receivedAt: Date.now() - secondsAgo * 1000 }),
        maxTalkMs: 30_000,
        ...overrides,
      })
    const { rerender } = render(<TalkButton state={state(10)} />)
    const warning = screen.getByTestId('talk-warning')
    expect(warning).toHaveAttribute('role', 'status')
    expect(warning).toBeEmptyDOMElement()

    rerender(<TalkButton state={state(25.5)} />)
    expect(warning).toHaveTextContent('5 seconds left')
    // The same words as the seconds run down, so it is read out once.
    rerender(<TalkButton state={state(28)} />)
    expect(warning).toHaveTextContent('5 seconds left')
  })

  test("does not warn about time on a very short limit or on someone else's turn", () => {
    const mine = makeFloor({ mine: true, receivedAt: Date.now() - 4_000 })
    const { rerender } = render(
      <TalkButton state={makeState({ talk: TalkPhase.LIVE, floor: mine, maxTalkMs: 8_000 })} />,
    )
    expect(screen.getByTestId('talk-warning')).toBeEmptyDOMElement()

    const theirs = makeFloor({ receivedAt: Date.now() - 27_000 })
    rerender(<TalkButton state={makeState({ floor: theirs, maxTalkMs: 30_000 })} />)
    expect(screen.getByTestId('talk-warning')).toBeEmptyDOMElement()
  })

  test('leaving the window releases the button', () => {
    render(<TalkButton state={makeState({ talk: TalkPhase.LIVE })} />)
    // user-event has no way to take focus away from the whole window.
    fireEvent.blur(window)
    expect(store.release).toHaveBeenCalledTimes(1)
  })

  test('stops listening for keys once removed', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<TalkButton state={makeState()} />)
    unmount()
    await user.keyboard('[Space]')
    expect(store.press).not.toHaveBeenCalled()
    expect(store.release).not.toHaveBeenCalled()
  })
})
