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
- Components act by calling the store singleton: `store.join()`, `store.press()`, `store.release()`, `store.catchUp()`, `store.markSeen()`, `store.setLanguage()`, `store.leave()`. They never touch the socket or the audio engine themselves.
- Anything worked out from the state (the talk button's mode, the status line) is a `lib/` function, so it can be tested without rendering.
- `useState` in a component is for what only that component cares about: form fields, a "copied" flash.

## Rules

- Use `default export` for components
- Props typed inline with `type` (not `interface`), defined above the component, named `<Component>Props`
- Use the `FC<Props>` typing pattern
- Follow the annotated import order above — group imports with comments (`// React`, `// Lib`, etc.)
- Always import local files via the full `@/` alias path — never relative paths (`../`, `./`), even for a sibling component
- Add `data-testid` attributes to key interactive elements and root containers to support E2E tests

## Styling

- Hand-written CSS in `web/src/styles.css`, carried over from the original app — no component library and no CSS-in-JS
- One theme so far: the basic one (a handheld radio: dark casing, condensed labels). The other themes and the switch between them come later
- State is shown through `data-*` attributes that the stylesheet keys on (`data-mode` on the talk button, `data-state` on the connection label, `data-mine`, `data-talking`) — set the attribute, do not swap class names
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
