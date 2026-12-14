import { describe, expect, test } from 'vitest'

import { isTyping } from '@/lib/isTyping'

describe('isTyping', () => {
  test.each(['input', 'textarea', 'select'])('is true for a <%s>', (tag) => {
    expect(isTyping(document.createElement(tag))).toBe(true)
  })

  test('is true for an editable element', () => {
    const div = document.createElement('div')
    Object.defineProperty(div, 'isContentEditable', { value: true })
    expect(isTyping(div)).toBe(true)
  })

  test('is false for a button, the page, and nothing', () => {
    expect(isTyping(document.createElement('button'))).toBe(false)
    expect(isTyping(document.body)).toBe(false)
    expect(isTyping(null)).toBe(false)
  })
})
