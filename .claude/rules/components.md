---
paths:
  - 'web/src/**/components/**'
  - 'web/src/**/*.tsx'
---

# Components

## Organization

- **Components** (`web/src/components/`): one component per file, file named after the component
- Group by purpose in subdirectories once a folder passes a handful of files: `channel/`, `log/`, `join/`
- Hooks live in `web/src/hooks/`, utilities in `web/src/lib/`, types in `web/src/types/`, constants in `web/src/constants/`

## Component File Structure

```typescript
// React
import { type FC, useEffect, useRef } from 'react'

// Lib
import { getTalkMode } from '@/lib/getTalkMode'

// Store
import { store } from '@/store/store'

// Hooks
import { useSecondsLeft } from '@/hooks/useSecondsLeft'

// Components
import InviteButton from '@/components/InviteButton'

// Types
import type { State } from '@/types/state'

// Constants
import { TALK_LABELS } from '@/constants/talk'
import { TalkMode } from '@/constants/TalkMode'

type TalkButtonProps = {
  state: State
}

const TalkButton: FC<TalkButtonProps> = ({ state }) => {
  const mode = getTalkMode(state)

  return (
    <button
      type='button'
      className='talk'
      data-mode={mode}
      data-testid='talk-button'
      aria-label='Hold to talk'
      aria-pressed={mode === TalkMode.LIVE}
      onPointerDown={() => store.press()}
      onPointerUp={() => store.release()}
    >
      {TALK_LABELS[mode]}
    </button>
  )
}

export default TalkButton
```

## State

- All app state lives in `OngeaStore` (`web/src/store/`). `App` reads it once with `useOngea()` and passes `state` down as a prop.
- Components act by calling the store singleton: `store.join()`, `store.press()`, `store.release()`, `store.catchUp()`, `store.markSeen()`, `store.setLanguage()`, `store.setTheme()`, `store.leave()`. They never touch the socket or the audio engine themselves.
- Anything worked out from the state (the talk button's mode, the headline and the line under it, where the away marker goes) is a `lib/` function, so it can be tested without rendering.
- A component that needs something from elsewhere on the page takes it as a prop. `Mesh`, the animated background, is given `theme` and `live` by `App` and never reads the store.
- What the stylesheet decides and a component needs to know (how many people fit the crowded row) is read from CSS variables by a hook (`usePlaces` reads `--slot` and `--rows`), so each theme and screen size can say its own without the component changing
- `useState` in a component is for what only that component cares about: form fields, a "copied" flash, where in the conversation a brief was asked for.

## Rules

- Use `default export` for components
- Props typed inline with `type` (not `interface`), defined above the component, named `<Component>Props`
- Use the `FC<Props>` typing pattern
- Follow the annotated import order above — group imports with comments (`// React`, `// Lib`, etc.)
- Always import local files via the full `@/` alias path — never relative paths (`../`, `./`), even for a sibling component
- Add `data-testid` attributes to key interactive elements and root containers to support E2E tests

## Styling

- Hand-written CSS in `web/src/styles.css`, carried over from the original app — no component library and no CSS-in-JS
- Four themes over one layout: dark (the default), light, 90s (`retro`) and basic (the look the app shipped with first). Each is a block of CSS variables under `:root[data-theme='…']`; `retro` and `basic` also reshape a few parts in their own section at the end of the file
- The theme is state: `store.setTheme()` saves it and `applyTheme` sets `data-theme` on `<html>`. `index.html` sets the same attribute before the first paint, so its key, ids and default must match `constants/themes.ts`
- Buttons are `.chip` (quiet) or `.primary` (the main action). In the dark, light and basic themes both fill with ink on hover, focus and press, and the label inverts where the ink has reached (the "Wash" section of the stylesheet; `useWash` in `App` sets where the ink starts). A new button gets one of the two classes and nothing else; do not set `color` or `background` on it directly, set `--rest-ink` and `--rest-bg`. The 90s theme has its own pressed-in buttons
- A new part of the screen is styled once with the variables, then checked in all four themes; add a theme override only where the variables cannot say it
- A new theme needs: a value in `Theme`, an entry in `THEMES` and in `MESH_LOOKS` (`null` for no background net), its variable block, and its id in the `index.html` script
- State is shown through `data-*` attributes that the stylesheet keys on (`data-mode` on the talk button and the talk panel, `data-state` on the connection label, `data-mine`, `data-talking`, `data-refused`, `data-alert`) — set the attribute, do not swap class names
- Style with `className`; avoid inline `style` except for values computed at runtime
- Colours, spacing and fonts come from the CSS custom properties defined at the top of the stylesheet — never hardcode a colour in a component or a rule

## Accessibility

- All interactive elements (buttons, links, inputs) must have accessible labels — use `aria-label` when visible text is absent (e.g., icon-only buttons)
- Use semantic HTML elements: `<button>` for actions, `<a>` for navigation — don't use `<div onClick>`
- Ensure keyboard navigation works: focusable elements, logical tab order, Enter/Space to activate. The talk button must work from the keyboard (space bar)
- State that is shown only by colour (who is talking, connection status) also needs text or an `aria-*` attribute

## Performance

- Use `React.memo()` for components rendered in lists (log entries, members) that receive stable props
- Use `useMemo()` for expensive computations and `useCallback()` for handlers passed to memoized children
- Don't prematurely optimize — only memoize when there's a measurable re-render problem

## Testing

- **Every new component must ship with a Vitest spec.** Whenever you create `web/src/components/SomeComponent.tsx`, also create `web/__tests__/components/SomeComponent.spec.tsx` mirroring the source path. The work is not complete until the test exists and passes.
- Cover at minimum: (1) renders with required props, (2) each conditional/variant branch, (3) every store method is called with the right argument on the user interaction that triggers it (use `@testing-library/user-event`, not `fireEvent`).
- Use `data-testid` attributes on root containers and key interactive elements so E2E tests can target them with `getByTestId`
