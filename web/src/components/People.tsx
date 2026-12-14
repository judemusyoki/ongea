// React
import type { FC } from 'react'

// Lib
import { getInitial } from '@/lib/getInitial'
import { getTalkMode } from '@/lib/getTalkMode'

// Types
import type { State } from '@/types/state'

// Constants
import { TalkMode } from '@/constants/TalkMode'

type PeopleProps = {
  state: State
}

/** Everyone else on the channel, above the talk button. Whoever is talking is marked here and nowhere louder. */
const People: FC<PeopleProps> = ({ state }) => {
  const mode = getTalkMode(state)
  const talkerId = state.floor?.holder.id
  const others = state.members.filter((member) => member.id !== state.userId)

  return (
    <div className='people' data-testid='people'>
      <span className='eyebrow people-count' data-testid='people-count'>
        On channel · {state.members.length}
      </span>
      {others.length === 0 ? (
        <p className='alone' data-testid='alone-hint'>
          Nobody else is here yet. Send them the invite link.
        </p>
      ) : (
        <ul>
          {others.map((member) => {
            const talking = member.id === talkerId
            return (
              <li key={member.id} data-talking={talking ? 'true' : undefined} data-testid='person'>
                {/* `data-node` is where the background net ends its line from the talk button. */}
                <span className='node' data-node aria-hidden='true'>
                  {getInitial(member.name)}
                </span>
                <span className='person-name'>{member.name}</span>
                <span className='person-note' data-testid='person-note'>
                  {talking && (
                    <span className='bars' aria-hidden='true'>
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                  {talking ? 'talking' : mode === TalkMode.LIVE ? 'hears you' : 'listening'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default People
