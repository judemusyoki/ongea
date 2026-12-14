// React
import { useSyncExternalStore } from 'react'

// Store
import { store } from '@/store/store'

// Types
import type { State } from '@/types/state'

/** The store's current state. The component re-renders whenever it changes. */
export const useOngea = (): State => {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
