/**
 * The parts of the Web Speech API this app uses. TypeScript's DOM library does
 * not ship them, because the API is not in every browser.
 */

export type RecognitionResult = {
  readonly isFinal: boolean
  readonly [index: number]: { readonly transcript: string } | undefined
}

export type RecognitionEvent = {
  resultIndex: number
  results: ArrayLike<RecognitionResult>
}

export type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

export type RecognitionCtor = new () => Recognition
