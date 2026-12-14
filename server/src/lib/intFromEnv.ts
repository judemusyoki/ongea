/** Reads a positive whole number from the environment, or returns `fallback`. */
export const intFromEnv = (name: string, fallback: number): number => {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}
