import { describe, expect, test } from 'vitest'

import { fitPeople } from '@/lib/fitPeople'

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `id-${index + 1}`, name: `P${index + 1}` }))

const names = (shown: { name: string }[]) => shown.map((member) => member.name)

describe('fitPeople', () => {
  test('shows everyone when there is room', () => {
    const others = people(5)
    expect(fitPeople(others, 5, undefined)).toBe(others)
    expect(fitPeople(others, Infinity, undefined)).toBe(others)
  })

  test('keeps one place for "+N" when there is not', () => {
    expect(names(fitPeople(people(10), 5, undefined))).toEqual(['P1', 'P2', 'P3', 'P4'])
  })

  test('a talker who already has a place stays where they are', () => {
    expect(names(fitPeople(people(10), 5, 'id-2'))).toEqual(['P1', 'P2', 'P3', 'P4'])
  })

  test('a talker who would be hidden borrows the last place, and nobody else moves', () => {
    expect(names(fitPeople(people(10), 5, 'id-9'))).toEqual(['P1', 'P2', 'P3', 'P9'])
  })

  test('with two places, the one person shown is whoever is talking', () => {
    expect(names(fitPeople(people(10), 2, undefined))).toEqual(['P1'])
    expect(names(fitPeople(people(10), 2, 'id-7'))).toEqual(['P7'])
  })

  test('ignores a talker who is not among the others (me, or someone who left)', () => {
    expect(names(fitPeople(people(10), 5, 'me'))).toEqual(['P1', 'P2', 'P3', 'P4'])
  })
})
