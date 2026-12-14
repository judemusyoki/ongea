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
