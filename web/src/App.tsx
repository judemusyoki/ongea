// React
import type { FC } from 'react'

// Hooks
import { useOngea } from '@/hooks/useOngea'

// Components
import ChannelScreen from '@/components/ChannelScreen'
import JoinScreen from '@/components/JoinScreen'

// Constants
import { Screen } from '@/constants/Screen'

const App: FC = () => {
  const state = useOngea()

  return state.screen === Screen.JOIN ? (
    <JoinScreen error={state.joinError} />
  ) : (
    <ChannelScreen state={state} />
  )
}

export default App
