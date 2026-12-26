// SPDX-License-Identifier: MPL-2.0
// Čítanie nahlas hlasom prehliadača.

import type { HlasZariadenia } from './rozhranie'

type Hlas = Pick<SpeechSynthesisVoice, 'lang' | 'localService' | 'default'>
/** Text receptu nesmie odísť na internet, preto len hlas, ktorý beží v zariadení. */
export function vyberHlas<T extends Hlas>(hlasy: readonly T[], jazyk: string): T | undefined {
  const moje = hlasy.filter((h) => h.localService && h.lang.toLowerCase().split(/[-_]/)[0] === jazyk)
  return moje.find((h) => h.default) ?? moje[0]
}

/** Zoznam hlasov si prehliadač pripravuje až na prvé opýtanie. */
const pockajNaHlasy = (): Promise<unknown> =>
  new Promise((hotovo) => {
    speechSynthesis.addEventListener('voiceschanged', hotovo, { once: true })
    setTimeout(hotovo, 1000)
  })

export function hlasWeb(): HlasZariadenia | undefined {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance !== 'function') return undefined
  let poradie = 0
  /** Prehliadač vetu zahodí, keď na ňu nikto neukazuje, a koniec by neohlásil. */
  let veta: SpeechSynthesisUtterance | undefined
  const zastav = () => {
    poradie++
    speechSynthesis.cancel()
  }
  return {
    zastav,
    priprav: () => void speechSynthesis.getVoices(),
    async citaj(text, jazyk, koniec) {
      zastav()
      const moje = poradie
      if (speechSynthesis.getVoices().length === 0) {
        await pockajNaHlasy()
        if (moje !== poradie) return true
      }
      const hlas = vyberHlas(speechSynthesis.getVoices(), jazyk)
      if (!hlas) return false
      veta = new SpeechSynthesisUtterance(text)
      veta.voice = hlas
      veta.lang = hlas.lang
      veta.onend = veta.onerror = () => {
        if (moje === poradie) koniec()
      }
      speechSynthesis.speak(veta)
      return true
    },
  }
}
