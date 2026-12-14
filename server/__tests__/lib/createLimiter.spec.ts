import { describe, expect, test } from 'vitest'

import { createLimiter } from '@/lib/createLimiter'

/** A task that stays running until the spec lets it finish. */
const held = () => {
  let finish: (value: string) => void = () => {}
  let fail: (error: Error) => void = () => {}
  let started = false
  const task = () => {
    started = true
    return new Promise<string>((resolve, reject) => {
      finish = resolve
      fail = reject
    })
  }
  return {
    task,
    isStarted: () => started,
    finish: (value: string) => finish(value),
    fail: (error: Error) => fail(error),
  }
}

/** Lets promise callbacks that are already queued run. */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve))

describe('createLimiter', () => {
  test('hands back what the task returns', async () => {
    const limit = createLimiter(2)
    await expect(limit(async () => 'done')).resolves.toBe('done')
  })

  test('runs at most `max` tasks at once and starts the next as one finishes', async () => {
    const limit = createLimiter(2)
    const jobs = [held(), held(), held(), held()]
    const results = jobs.map((job) => limit(job.task))
    await settle()
    expect(jobs.map((job) => job.isStarted())).toEqual([true, true, false, false])

    jobs[1]!.finish('second')
    await settle()
    expect(
      jobs.map((job) => job.isStarted()),
      'first come, first served',
    ).toEqual([true, true, true, false])

    jobs[0]!.finish('first')
    jobs[2]!.finish('third')
    await settle()
    expect(jobs[3]!.isStarted()).toBe(true)
    jobs[3]!.finish('fourth')

    await expect(Promise.all(results)).resolves.toEqual(['first', 'second', 'third', 'fourth'])
  })

  test('a failed task passes its error on and frees its slot', async () => {
    const limit = createLimiter(1)
    const failing = held()
    const waiting = held()
    const failed = limit(failing.task)
    const next = limit(waiting.task)
    await settle()
    expect(waiting.isStarted()).toBe(false)

    failing.fail(new Error('model unavailable'))
    await expect(failed).rejects.toThrow('model unavailable')
    await settle()
    expect(waiting.isStarted()).toBe(true)

    waiting.finish('ok')
    await expect(next).resolves.toBe('ok')
  })

  test('is free again once everything has finished', async () => {
    const limit = createLimiter(1)
    await limit(async () => 'a')
    await limit(async () => 'b')
    const job = held()
    const result = limit(job.task)
    await settle()
    expect(job.isStarted()).toBe(true)
    job.finish('c')
    await expect(result).resolves.toBe('c')
  })
})
