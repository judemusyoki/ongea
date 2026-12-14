// React
import type { FC } from 'react'

// Lib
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

  return (
    <>
      <Mesh theme={state.theme} live={onChannel && getTalkMode(state) === TalkMode.LIVE} />
      {onChannel ? (
        <ChannelScreen state={state} />
      ) : (
        <JoinScreen error={state.joinError} theme={state.theme} />
      )}
    </>
  )
}

export default App
