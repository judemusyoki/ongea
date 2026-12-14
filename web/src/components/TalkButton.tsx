// React
import { type FC, useEffect, useId, useRef } from 'react'

// Lib
import { findControl } from '@/lib/findControl'
import { getTalkMode } from '@/lib/getTalkMode'
import { hasKeyboard } from '@/lib/hasKeyboard'
import { isTyping } from '@/lib/isTyping'
import { isVirtualPointer } from '@/lib/isVirtualPointer'

// Store
import { store } from '@/store/store'

// Hooks
import { useSecondsLeft } from '@/hooks/useSecondsLeft'
import { useTabbing } from '@/hooks/useTabbing'

// Types
import type { State } from '@/types/state'

// Constants
import { CLICK_AFTER_HOLD_MS, TALK_LABELS, TALK_WARNING_S } from '@/constants/talk'
import { TalkMode } from '@/constants/TalkMode'

type TalkButtonProps = {
  state: State
}

const TalkButton: FC<TalkButtonProps> = ({ state }) => {
  const ref = useRef<HTMLButtonElement>(null)
  const detailId = useId()
  // True while a finger, a mouse button or the space bar is holding the button down.
  const held = useRef(false)
  // When that hold ended. The browser follows it with a click, which is not a second press.
  const releasedAt = useRef(0)
  const tabbing = useTabbing()
  const mode = getTalkMode(state)
  const floor = state.floor
  const maxTalkMs = state.maxTalkMs
  const secondsLeft = useSecondsLeft(floor, maxTalkMs)

  // Loudness (read by the background net) and the time-limit ring, driven straight into CSS variables
  // so React does not re-render 60 times a second.
  useEffect(() => {
    let frame = 0
    const draw = () => {
      const button = ref.current
      if (button) {
        button.style.setProperty('--level', store.audio.readLevel().toFixed(3))
        const progress = floor ? Math.min(1, (Date.now() - floor.receivedAt) / maxTalkMs) : 0
        button.style.setProperty('--progress', progress.toFixed(4))
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [floor, maxTalkMs])

  /** Ends a hold, however it was being held. Safe to call when nothing is. */
  const letGo = () => {
    if (held.current) releasedAt.current = Date.now()
    held.current = false
    store.release()
  }

  // Space bar is the talk key anywhere on the page, except while typing or on a button tabbed to.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isTyping(event.target)) return
      // Tabbed to another button, space presses that button, as it does on any page. A button that
      // was clicked keeps the focus too, and there space still talks.
      const control = findControl(event.target)
      if (tabbing.current && control && control !== ref.current) return
      event.preventDefault()
      if (event.repeat) return
      held.current = true
      store.press()
    }
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space') letGo()
    }
    const release = () => letGo()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    // Switching tabs or windows mid-sentence must not leave the mic open.
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', release)
    }
  }, [tabbing])

  const counting = mode === TalkMode.LIVE || mode === TalkMode.RECEIVING
  const detail = counting
    ? `${secondsLeft ?? 0} s left`
    : mode === TalkMode.IDLE
      ? hasKeyboard()
        ? 'or hold space'
        : 'one at a time'
      : ''
  // Pressed while someone else has the channel: the store raises a notice, the button shows it was refused.
  const refused = mode === TalkMode.RECEIVING && Boolean(state.notice)
  // The countdown is only on the screen, so near the end of my own turn a screen reader says it once.
  const nearlyOut =
    mode === TalkMode.LIVE &&
    // A limit this short is over before a warning would help.
    maxTalkMs / 1000 > TALK_WARNING_S * 2 &&
    secondsLeft !== null &&
    secondsLeft <= TALK_WARNING_S

  return (
    <>
      <button
        ref={ref}
        type='button'
        className='talk'
        data-mode={mode}
        data-refused={refused ? 'true' : undefined}
        data-testid='talk-button'
        // The name is the large label alone. With the countdown in it the name would change every
        // second, and some screen readers read a focused button's name out each time it changes.
        // The line under the label is the description instead: read once, after the name.
        aria-label={TALK_LABELS[mode]}
        aria-describedby={detail ? detailId : undefined}
        aria-pressed={mode === TalkMode.LIVE}
        aria-disabled={mode === TalkMode.OFFLINE || mode === TalkMode.NO_MIC}
        // Arriving on the channel puts a keyboard or screen reader straight on the button.
        autoFocus
        onPointerDown={(event) => {
          // A screen reader's press cannot be held. Its click, below, switches talking on and off.
          if (isVirtualPointer(event)) return
          event.currentTarget.setPointerCapture(event.pointerId)
          held.current = true
          store.press()
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onLostPointerCapture={letGo}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          // Enter held down repeats the click, which would switch talking on and off many times a second.
          if (event.key === 'Enter' && event.repeat) event.preventDefault()
        }}
        onKeyUp={(event) => {
          // Space was a hold, handled above. Stop the browser turning its release into a click.
          if (event.code === 'Space') event.preventDefault()
        }}
        onClick={() => {
          // The click that ends a hold belongs to that hold.
          if (held.current || Date.now() - releasedAt.current < CLICK_AFTER_HOLD_MS) return
          // Enter, or a screen reader activating the button: once to start talking, again to stop.
          if (mode === TalkMode.LIVE || mode === TalkMode.REQUESTING) store.release()
          else store.press()
        }}
      >
        <svg className='talk-ring' viewBox='0 0 100 100' aria-hidden='true'>
          <circle cx='50' cy='50' r='47' pathLength='1' />
        </svg>
        <span className='talk-label' data-testid='talk-label'>
          {TALK_LABELS[mode]}
        </span>
        <span id={detailId} className='talk-detail' data-testid='talk-detail'>
          {detail}
        </span>
      </button>
      <span className='sr-only' role='status' data-testid='talk-warning'>
        {nearlyOut ? `${TALK_WARNING_S} seconds left` : ''}
      </span>
    </>
  )
}

export default TalkButton
