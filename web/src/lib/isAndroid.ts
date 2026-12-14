/** True on an Android device, where pointer events from a real finger and from TalkBack look different from everywhere else. */
export const isAndroid = (): boolean => {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
}
