/** An environment value with the space around it removed, or undefined when it is unset or blank. */
export const cleanEnvValue = (value: string | undefined): string | undefined => {
  return value?.trim() || undefined
}
