/** A duration as whole seconds for the log ("3 s"), never less than one. */
export const formatSeconds = (durationMs: number): string => {
  return `${Math.max(1, Math.round(durationMs / 1000))} s`
}
