// SPDX-License-Identifier: MPL-2.0
// Ktorým hlasom recept prečítať. Text receptu nesmie odísť na internet, preto len hlas, ktorý beží v zariadení.

import type { Jazyk } from '../../texty/jazyky'

/** Jazyk receptu podľa písmen, ktoré iný z našich jazykov nemá; inak jazyk aplikácie. */
export function jazykTextu(text: string, aplikacia: Jazyk): Jazyk {
  const t = text.normalize('NFC').toLowerCase()
  if (/[а-яё]/u.test(t)) return 'ru'
  if (/[řěů]/u.test(t)) return 'cs'
  if (/[ľĺŕ]/u.test(t)) return 'sk'
  return aplikacia
}

type Hlas = Pick<SpeechSynthesisVoice, 'lang' | 'localService' | 'default'>
export function vyberHlas<T extends Hlas>(hlasy: readonly T[], jazyk: Jazyk): T | undefined {
  const moje = hlasy.filter((h) => h.localService && h.lang.toLowerCase().split(/[-_]/)[0] === jazyk)
  return moje.find((h) => h.default) ?? moje[0]
}
