// React
import type { FC } from 'react'

// Store
import { store } from '@/store/store'

// Constants
import type { Theme } from '@/constants/Theme'
import { THEMES } from '@/constants/themes'

type ThemeSwitchProps = {
  /** The theme in use now. */
  theme: Theme
}

/** One segment per theme, the current one pressed in. */
const ThemeSwitch: FC<ThemeSwitchProps> = ({ theme }) => {
  return (
    <div className='themes' role='group' aria-label='Theme' data-testid='theme-switch'>
      {THEMES.map((option) => (
        <button
          key={option.id}
          type='button'
          aria-pressed={option.id === theme}
          data-testid={`theme-${option.id}`}
          onClick={() => store.setTheme(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default ThemeSwitch
