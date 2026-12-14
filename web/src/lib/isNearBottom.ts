// Constants
import { FOLLOW_SLACK_PX } from '@/constants/talk'

/** True when a scrolling element is at, or within a few lines of, its end. */
export const isNearBottom = (element: HTMLElement): boolean => {
  return element.scrollHeight - element.scrollTop - element.clientHeight < FOLLOW_SLACK_PX
}
