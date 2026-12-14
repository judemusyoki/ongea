/** Returns a function that runs tasks with at most `max` going at once; the rest wait their turn, first come first served. */
export const createLimiter = (max: number): (<T>(task: () => Promise<T>) => Promise<T>) => {
  let running = 0
  const waiting: (() => void)[] = []

  return async (task) => {
    if (running < max) {
      running += 1
    } else {
      // The slot is handed over directly by whoever finishes, so `running` stays as it is.
      await new Promise<void>((resolve) => waiting.push(resolve))
    }
    try {
      return await task()
    } finally {
      const next = waiting.shift()
      if (next) next()
      else running -= 1
    }
  }
}
