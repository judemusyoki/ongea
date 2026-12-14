// React
import { type FC, useEffect, useRef } from 'react'

// Lib
import { getTalkMode } from '@/lib/getTalkMode'
import { hasKeyboard } from '@/lib/hasKeyboard'
import { isTyping } from '@/lib/isTyping'

// Store
import { store } from '@/store/store'

// Hooks
import { useSecondsLeft } from '@/hooks/useSecondsLeft'

// Types
import type { State } from '@/types/state'

// Constants
import { TALK_LABELS } from '@/constants/talk'
import { TalkMode } from '@/constants/TalkMode'

type TalkButtonProps = {
  state: State
}

const TalkButton: FC<TalkButtonProps> = ({ state }) => {
  const ref = useRef<HTMLButtonElement>(null)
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

  // Space bar is the talk key anywhere on the page, except while typing.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isTyping(event.target)) return
      event.preventDefault()
      if (!event.repeat) store.press()
    }
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space') store.release()
    }
    const release = () => store.release()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    // Switching tabs or windows mid-sentence must not leave the mic open.
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', release)
    }
  }, [])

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

  return (
    <button
      ref={ref}
      type='button'
      className='talk'
      data-mode={mode}
      data-refused={refused ? 'true' : undefined}
      data-testid='talk-button'
      aria-label='Hold to talk'
      aria-pressed={mode === TalkMode.LIVE}
      aria-disabled={mode === TalkMode.OFFLINE || mode === TalkMode.NO_MIC}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        store.press()
      }}
      onPointerUp={() => store.release()}
      onPointerCancel={() => store.release()}
      onLostPointerCapture={() => store.release()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <svg className='talk-ring' viewBox='0 0 100 100' aria-hidden='true'>
        <circle cx='50' cy='50' r='47' pathLength='1' />
      </svg>
      <span className='talk-label' data-testid='talk-label'>
        {TALK_LABELS[mode]}
      </span>
      <span className='talk-detail' data-testid='talk-detail'>
        {detail}
      </span>
    </button>
  )
}

export default TalkButton
