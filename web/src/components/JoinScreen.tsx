// React
import { type FC, type FormEvent, useState } from 'react'

// Lib
import { channelFromLink } from '@/lib/channelFromLink'
import { getPreference } from '@/lib/getPreference'
import { normaliseChannel } from '@/lib/normaliseChannel'
import { savePreference } from '@/lib/savePreference'

// Store
import { store } from '@/store/store'

// Components
import ThemeSwitch from '@/components/ThemeSwitch'

// Constants
import { CHANNEL_MAX_CHARS, DEFAULT_CHANNEL, NAME_MAX_CHARS } from '@/constants/store'
import type { Theme } from '@/constants/Theme'

type JoinScreenProps = {
  /** Why the last attempt to join failed, if it did. */
  error: string | null
  theme: Theme
}

const JoinScreen: FC<JoinScreenProps> = ({ error, theme }) => {
  const [name, setName] = useState(() => getPreference('name') ?? '')
  const [channel, setChannel] = useState(
    () => channelFromLink() || getPreference('channel') || DEFAULT_CHANNEL,
  )

  const submit = (event: FormEvent) => {
    event.preventDefault()
    savePreference('name', name.trim())
    savePreference('channel', normaliseChannel(channel))
    void store.join(name, channel)
  }

  return (
    <main className='join' data-testid='join-screen'>
      <div className='join-theme'>
        <ThemeSwitch theme={theme} />
      </div>
      <form className='join-card' onSubmit={submit}>
        <div className='brand'>
          <span className='brand-led' aria-hidden='true' />
          <h1>Ongea Sasa</h1>
        </div>
        <p className='join-lede'>
          Hold to talk. One voice at a time. An AI brief for anyone who missed it.
        </p>

        <label className='field' htmlFor='join-name'>
          <span>Your name</span>
          <input
            id='join-name'
            data-testid='join-name'
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX_CHARS}
            autoComplete='nickname'
            autoFocus
            required
          />
        </label>
        <label className='field' htmlFor='join-channel'>
          <span>Channel</span>
          <input
            id='join-channel'
            data-testid='join-channel'
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            maxLength={CHANNEL_MAX_CHARS}
            autoCapitalize='none'
            spellCheck={false}
            required
          />
        </label>

        {error && (
          <p className='join-error' role='alert' data-testid='join-error'>
            {error}
          </p>
        )}

        <button className='primary' type='submit' data-testid='join-submit'>
          Join channel
        </button>
        <p className='join-hint'>
          Your browser will ask for the microphone. Anyone who joins the same channel name can hear
          you.
        </p>
      </form>
    </main>
  )
}

export default JoinScreen
