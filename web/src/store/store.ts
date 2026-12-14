// Store
import { OngeaStore } from '@/store/OngeaStore'

/** The one store for this tab. Components call its methods; `useOngea` reads its state. */
export const store = new OngeaStore()
