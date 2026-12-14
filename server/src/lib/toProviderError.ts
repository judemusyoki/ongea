// Constants
import { ERROR_DETAIL_MAX_CHARS } from '@/constants/speech'

/** The error for a provider reply that was not a success: who answered, the status, and the start of what it said. */
export const toProviderError = async (provider: string, response: Response): Promise<Error> => {
  const detail = (await response.text().catch(() => '')).slice(0, ERROR_DETAIL_MAX_CHARS)
  return new Error(`${provider} answered ${response.status}${detail ? `: ${detail}` : ''}`)
}
