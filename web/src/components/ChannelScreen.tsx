// React
import type { FC } from 'react'

// Lib
import { getStatusLine } from '@/lib/getStatusLine'

// Store
import { store } from '@/store/store'

// Components
import CatchUp from '@/components/CatchUp'
import InviteButton from '@/components/InviteButton'
import Log from '@/components/Log'
import TalkButton from '@/components/TalkButton'

// Types
import type { State } from '@/types/state'

// Constants
import { CONNECTION_LABELS } from '@/constants/connection'

type ChannelScreenProps = {
  state: State
}

const ChannelScreen: FC<ChannelScreenProps> = ({ state }) => {
  const talkerId = state.floor?.holder.id

  return (
    <div className='channel' data-testid='channel-screen'>
      <header className='bar'>
        <div className='bar-channel'>
          <span className='eyebrow'>Channel</span>
          <strong data-testid='channel-name'>{state.channel}</strong>
        </div>
        <span className='conn' data-state={state.connection} data-testid='connection-status'>
          {CONNECTION_LABELS[state.connection]}
        </span>
        <div className='bar-actions'>
          <InviteButton />
          <button
            type='button'
            className='ghost'
            data-testid='leave-button'
            onClick={() => store.leave()}
          >
            Leave
          </button>
        </div>
      </header>

      <section className='panel talk-panel' aria-label='Talk'>
        <TalkButton state={state} />
        <p
          className='status'
          role='status'
          data-alert={state.notice ? 'true' : undefined}
          data-testid='status-line'
        >
          {getStatusLine(state)}
        </p>

        <div className='members'>
          <span className='eyebrow'>On channel · {state.members.length}</span>
          <ul data-testid='member-list'>
            {state.members.map((member) => (
              <li
                key={member.id}
                data-talking={member.id === talkerId ? 'true' : undefined}
                data-testid='member'
              >
                {member.name}
                {member.id === state.userId && <span className='you'>you</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className='side'>
        <CatchUp state={state} />
        <Log state={state} />
      </section>
    </div>
  )
}

export default ChannelScreen
