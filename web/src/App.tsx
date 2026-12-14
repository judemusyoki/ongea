// React
import type { FC } from 'react'

// Lib
import { getArrivalNotice } from '@/lib/getArrivalNotice'
import { getTalkMode } from '@/lib/getTalkMode'

// Hooks
import { useOngea } from '@/hooks/useOngea'
import { useWash } from '@/hooks/useWash'

// Components
import ChannelScreen from '@/components/ChannelScreen'
import JoinScreen from '@/components/JoinScreen'
import Mesh from '@/components/Mesh'

// Constants
import { Screen } from '@/constants/Screen'
import { TalkMode } from '@/constants/TalkMode'

const App: FC = () => {
  const state = useOngea()
  useWash()
  const onChannel = state.screen === Screen.CHANNEL
  const arrival = onChannel ? getArrivalNotice(state) : ''

  return (
    <>
      <Mesh theme={state.theme} live={onChannel && getTalkMode(state) === TalkMode.LIVE} />
      {/* On the page from the start, so a screen reader reads what is put in it later: which
          channel I have arrived on, and what was said there without me. */}
      <p className='sr-only' aria-live='polite' data-testid='arrival'>
        {onChannel && <span>On channel {state.channel}. </span>}
        {arrival && <span>{arrival}</span>}
      </p>
      {onChannel ? (
        <ChannelScreen state={state} />
      ) : (
        <JoinScreen error={state.joinError} theme={state.theme} />
      )}
    </>
  )
}

export default App
