import { afterEach, describe, expect, test } from 'vitest'

import { findControl } from '@/lib/findControl'

/** Puts `html` on the page and returns the element with `id='target'`. */
const place = (html: string): HTMLElement => {
  document.body.innerHTML = html
  return document.getElementById('target')!
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('findControl', () => {
  test('finds a button, a link and a summary', () => {
    for (const html of [
      '<button id="target">Leave</button>',
      '<a id="target" href="/x">Link</a>',
      '<details><summary id="target">More</summary></details>',
    ]) {
      const target = place(html)
      expect(findControl(target)).toBe(target)
    }
  })

  test('finds the button around what the key press landed on', () => {
    const label = place('<button id="button"><span id="target">Leave</span></button>')
    expect(findControl(label)).toBe(document.getElementById('button'))
  })

  test('is null for a link that goes nowhere, plain text, the page and nothing', () => {
    expect(findControl(place('<a id="target">Not a link</a>'))).toBeNull()
    expect(findControl(place('<p id="target">Words</p>'))).toBeNull()
    expect(findControl(document.body)).toBeNull()
    expect(findControl(null)).toBeNull()
  })
})
