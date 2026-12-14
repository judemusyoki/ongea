// React
import { type FC, useEffect, useId, useRef } from 'react'

// Lib
import { getInitial } from '@/lib/getInitial'
import { getPersonNote } from '@/lib/getPersonNote'

// Components
import Bars from '@/components/Bars'

// Types
import type { Member } from '@ongea/shared/types'

type RosterProps = {
  open: boolean
  members: Member[]
  userId: string | null
  /** Whoever has the floor, if anyone. */
  talkerId: string | undefined
  /** True while I am on air. */
  onAir: boolean
  onClose: () => void
}

/** Everyone on the channel, me first, with names in full: a card on a wide screen, a sheet from the bottom on a phone. */
const Roster: FC<RosterProps> = ({ open, members, userId, talkerId, onAir, onClose }) => {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  const me = members.filter((member) => member.id === userId)
  const others = members.filter((member) => member.id !== userId)

  return (
    // Escape closes it natively, which arrives here as `onClose`. So does a click on the dimmed
    // area outside the card: that click lands on the dialog itself, not on anything inside it.
    <dialog
      ref={dialog}
      className='roster'
      aria-labelledby={titleId}
      data-testid='roster'
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className='roster-card'>
        <header className='roster-head'>
          <h2 id={titleId}>On channel</h2>
          <span className='roster-count' data-testid='roster-count'>
            {members.length}
          </span>
          <button type='button' className='chip' data-testid='roster-close' onClick={onClose}>
            Close
          </button>
        </header>
        <ul className='roster-list'>
          {[...me, ...others].map((member) => {
            const mine = member.id === userId
            const talking = member.id === talkerId
            return (
              <li
                key={member.id}
                data-talking={talking ? 'true' : undefined}
                data-testid='roster-person'
              >
                <span className='node' aria-hidden='true'>
                  {getInitial(member.name)}
                </span>
                <span className='roster-name'>
                  {member.name}
                  {mine && <span className='roster-you'> (you)</span>}
                </span>
                <span className='person-note' data-testid='roster-note'>
                  {talking && <Bars />}
                  {mine ? (talking ? 'on air' : '') : getPersonNote(talking, onAir)}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </dialog>
  )
}

export default Roster
