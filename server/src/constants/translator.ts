/**
 * The small, fast model: translation runs once per transmission per language being read on the
 * channel, so it has to be quick and cheap. The catch-up brief, which runs rarely and has to judge
 * what matters, keeps the large model.
 */
export const TRANSLATION_MODEL = 'claude-haiku-5-5'

/** Joining a channel with a long log asks for many translations at once; this many run side by side. */
export const MAX_TRANSLATIONS_AT_ONCE = 4

/** A sentence or two of translation that has not come back by now is given up on. */
export const TRANSLATION_TIMEOUT_MS = 20_000

/** Far more than a transcript of the longest transmission needs. */
export const TRANSLATION_MAX_TOKENS = 4_000
