// Node
import type { Server } from 'node:http'

// Server
import type { Hub } from '@/hub/Hub'

// Types
import type { GatewayOptions } from '@/types/gateway'
import type { HubOptions } from '@/types/hub'

export type AppOptions = HubOptions & GatewayOptions

export type App = {
  server: Server
  hub: Hub
  close(): Promise<void>
}
