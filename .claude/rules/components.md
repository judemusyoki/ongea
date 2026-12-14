---
paths:
  - 'web/src/**/components/**'
  - 'web/src/**/*.tsx'
---

# Components

The web client is not built yet. These rules apply from its first component.

## Organization

- **Components** (`web/src/components/`): one component per file, file named after the component
- Group by purpose in subdirectories once a folder passes a handful of files: `channel/`, `log/`, `join/`
- Hooks live in `web/src/hooks/`, utilities in `web/src/lib/`, types in `web/src/types/`, constants in `web/src/constants/`

## Component File Structure

```typescript
// React
import { type FC, useCallback, useState } from 'react'

// Lib
import { formatDuration } from '@/lib/formatDuration'

// Hooks
import { useOngea } from '@/hooks/useOngea'

// Components
import Log from '@/components/Log'

// Types
import type { Member } from '@ongea/shared/types'

// Constants
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

type TalkButtonProps = {
  disabled: boolean
  onPress: () => void
  onRelease: () => void
}

const TalkButton: FC<TalkButtonProps> = ({ disabled, onPress, onRelease }) => {
  const [held, setHeld] = useState(false)

  return (
    <button
      type='button'
      className='talk-button'
      data-testid='talk-button'
      aria-pressed={held}
      disabled={disabled}
      onPointerDown={onPress}
      onPointerUp={onRelease}
    >
      Hold to talk
    </button>
  )
}

export default TalkButton
```

## Rules

- Use `default export` for components
- Props typed inline with `type` (not `interface`), defined above the component, named `<Component>Props`
- Use the `FC<Props>` typing pattern
- Follow the annotated import order above — group imports with comments (`// React`, `// Lib`, etc.)
- Always import local files via the full `@/` alias path — never relative paths (`../`, `./`), even for a sibling component
- Add `data-testid` attributes to key interactive elements and root containers to support E2E tests

## Styling

- Hand-written CSS in `web/src/styles.css`, carried over from the original app — no component library and no CSS-in-JS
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
- Cover at minimum: (1) renders with required props, (2) each conditional/variant branch, (3) every callback prop is invoked with the right argument on the user interaction that triggers it (use `@testing-library/user-event`, not `fireEvent`).
- Use `data-testid` attributes on root containers and key interactive elements so E2E tests can target them with `getByTestId`
