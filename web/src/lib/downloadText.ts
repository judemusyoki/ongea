// Constants
import { REVOKE_AFTER_MS } from '@/constants/record'

/** Hands the browser a text file to save under `fileName`. */
export const downloadText = (fileName: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers read the file a moment after the click, so the address outlives it.
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS)
}
