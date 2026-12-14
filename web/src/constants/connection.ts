// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'

/** The text in the connection pill at the top of the channel screen. */
export const CONNECTION_LABELS: Record<ConnectionStatus, string> = {
  [ConnectionStatus.ONLINE]: 'Online',
  [ConnectionStatus.CONNECTING]: 'Connecting',
  [ConnectionStatus.RECONNECTING]: 'Reconnecting',
}
