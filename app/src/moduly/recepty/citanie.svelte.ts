// SPDX-License-Identifier: MPL-2.0
// Čítanie kroku nahlas hlasom zariadenia. Webová časť Androidu v našej aplikácii hlas nemá, tam sa tlačidlo neukáže (0012).

import type { Jazyk } from '../../texty/jazyky'
import { vyberHlas } from './hlas'

let hovori = $state(false)
export const citanie = {
  get hovori(): boolean {
    return hovori
  },
}
export const vieCitat = (): boolean => window.speechSynthesis !== undefined && typeof SpeechSynthesisUtterance === 'function'

/** Zoznam hlasov si prehliadač pripravuje až na prvé opýtanie. */
export const pripravHlasy = (): void => void (vieCitat() && speechSynthesis.getVoices())
const pockajNaHlasy = (): Promise<unknown> =>
  new Promise((hotovo) => {
    speechSynthesis.addEventListener('voiceschanged', hotovo, { once: true })
    setTimeout(hotovo, 1000)
  })

let poradie = 0
/** Prehliadač vetu zahodí, keď na ňu nikto neukazuje, a koniec by neohlásil. */
let veta: SpeechSynthesisUtterance | undefined

export function zastavCitanie(): void {
  poradie++
  hovori = false
  if (vieCitat()) speechSynthesis.cancel()
}

export async function citaj(text: string, jazyk: Jazyk): Promise<'cita' | 'bez_hlasu'> {
  zastavCitanie()
  const moje = poradie
  if (speechSynthesis.getVoices().length === 0) {
    await pockajNaHlasy()
    if (moje !== poradie) return 'cita'
  }
  const hlas = vyberHlas(speechSynthesis.getVoices(), jazyk)
  if (!hlas) return 'bez_hlasu'
  veta = new SpeechSynthesisUtterance(text)
  veta.voice = hlas
  veta.lang = hlas.lang
  veta.onend = veta.onerror = () => {
    if (moje === poradie) hovori = false
  }
  hovori = true
  speechSynthesis.speak(veta)
  return 'cita'
}
