// React
import type { FC } from 'react'

// Lib
import { getChannelStatus } from '@/lib/getChannelStatus'
import { getSpokenNotice } from '@/lib/getSpokenNotice'
import { getTalkMode } from '@/lib/getTalkMode'

// Store
import { store } from '@/store/store'

// Components
import InviteButton from '@/components/InviteButton'
import Log from '@/components/Log'
import People from '@/components/People'
import TalkButton from '@/components/TalkButton'
import ThemeSwitch from '@/components/ThemeSwitch'

// Types
import type { State } from '@/types/state'

// Constants
import { CONNECTION_LABELS } from '@/constants/connection'

type ChannelScreenProps = {
  state: State
}

/** A header, then the talk side and the conversation side by side. */
const ChannelScreen: FC<ChannelScreenProps> = ({ state }) => {
  const { headline, detail, alert } = getChannelStatus(state)

  return (
    <div className='channel' data-testid='channel-screen'>
      <header className='bar'>
        <div className='bar-channel'>
          <span className='eyebrow'>Channel</span>
          <strong data-testid='channel-name'>{state.channel}</strong>
          <span className='conn' data-state={state.connection} data-testid='connection-status'>
            {CONNECTION_LABELS[state.connection]}
          </span>
        </div>
        <div className='bar-actions'>
          <ThemeSwitch theme={state.theme} />
          <InviteButton />
          <button
            type='button'
            className='chip leave'
            data-testid='leave-button'
            onClick={() => store.leave()}
          >
            Leave
          </button>
        </div>
      </header>

      <main className='stage'>
        <section
          className='talk-panel'
          aria-label='Talk'
          data-mode={getTalkMode(state)}
          data-testid='talk-panel'
        >
          <People state={state} />

          <div className='status'>
            {/* Read out whenever it changes. Only this line, which is short: it is heard over whoever is talking. */}
            <h1
              className='headline'
              aria-live='polite'
              aria-atomic='true'
              data-testid='status-headline'
            >
              {headline}
            </h1>
            <p
              className='detail'
              data-alert={alert ? 'true' : undefined}
              data-testid='status-detail'
            >
              {detail}
            </p>
          </div>
          <p className='sr-only' role='status' data-testid='spoken-notice'>
            {getSpokenNotice(state)}
          </p>

          <TalkButton state={state} />

          <p className='talk-hint'>
            One person talks at a time and everyone on the channel hears them.
          </p>
        </section>

        <Log state={state} />
      </main>
    </div>
  )
}

export default ChannelScreen
