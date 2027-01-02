// SPDX-License-Identifier: MPL-2.0
// Lístok nad hrou (splnená úloha, nový objav): Esc ho zavrie ako okno. Otvorené okno nad ním má prednosť.

export const naEsc = (zavri: () => void) => (): (() => void) => {
  const klaves = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
    e.preventDefault()
    zavri()
  }
  addEventListener('keydown', klaves)
  return () => removeEventListener('keydown', klaves)
}
