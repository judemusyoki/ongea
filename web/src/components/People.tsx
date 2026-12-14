// React
import { type FC, useState } from 'react'

// Lib
import { fitPeople } from '@/lib/fitPeople'
import { getInitial } from '@/lib/getInitial'
import { getPersonNote } from '@/lib/getPersonNote'
import { getTalkMode } from '@/lib/getTalkMode'

// Hooks
import { usePlaces } from '@/hooks/usePlaces'

// Components
import Bars from '@/components/Bars'
import Roster from '@/components/Roster'

// Types
import type { State } from '@/types/state'

// Constants
import { ROOMY_MAX } from '@/constants/people'
import { TalkMode } from '@/constants/TalkMode'

type PeopleProps = {
  state: State
}

/**
 * Everyone else on the channel, above the talk button.
 *
 * A few people get a large node each. A crowd gets small ones on a fixed number of rows, ending in
 * "+N", so the block is the same height with 4 people or 40 and the talk button never moves under
 * a thumb. The full list is one tap away.
 */
const People: FC<PeopleProps> = ({ state }) => {
  const [rosterOpen, setRosterOpen] = useState(false)
  const onAir = getTalkMode(state) === TalkMode.LIVE
  const talkerId = state.floor?.holder.id
  const others = state.members.filter((member) => member.id !== state.userId)
  const crowded = others.length > ROOMY_MAX
  const { list, places } = usePlaces(crowded, state.theme)
  const shown = crowded ? fitPeople(others, places, talkerId) : others
  const hidden = others.length - shown.length
  const showAll = () => setRosterOpen(true)

  return (
    <>
      <div className='people' data-crowd={crowded ? 'true' : undefined} data-testid='people'>
        {crowded ? (
          // In a crowd the head count is the other way into the full list.
          <button
            type='button'
            className='eyebrow people-count'
            data-testid='people-count'
            onClick={showAll}
          >
            On channel · {state.members.length} <span className='people-all'>See all</span>
          </button>
        ) : (
          <span className='eyebrow people-count' data-testid='people-count'>
            On channel · {state.members.length}
          </span>
        )}

        {others.length === 0 ? (
          <p className='alone' data-testid='alone-hint'>
            Nobody else is here yet. Send them the invite link.
          </p>
        ) : (
          <ul ref={list}>
            {shown.map((member) => {
              const talking = member.id === talkerId
              return (
                <li
                  key={member.id}
                  data-talking={talking ? 'true' : undefined}
                  data-testid='person'
                >
                  {/* `data-node` is where the background net ends its line from the talk button. */}
                  <span className='node' data-node aria-hidden='true'>
                    {getInitial(member.name)}
                  </span>
                  <span className='person-name'>{member.name}</span>
                  <span className='person-note' data-testid='person-note'>
                    {talking && <Bars />}
                    {getPersonNote(talking, onAir)}
                  </span>
                </li>
              )
            })}
            {hidden > 0 && (
              <li className='more'>
                <button
                  type='button'
                  aria-label={`${hidden} more people. Show everyone on the channel.`}
                  data-testid='more-people'
                  onClick={showAll}
                >
                  <span className='node' data-node>
                    +{hidden}
                  </span>
                  <span className='person-name'>more</span>
                </button>
              </li>
            )}
          </ul>
        )}
      </div>

      <Roster
        open={rosterOpen}
        members={state.members}
        userId={state.userId}
        talkerId={talkerId}
        onAir={onAir}
        onClose={() => setRosterOpen(false)}
      />
    </>
  )
}

export default People
