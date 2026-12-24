// SPDX-License-Identifier: MPL-2.0
// V akom jazyku recept prečítať.

import type { Jazyk } from '../../texty/jazyky'

/** Jazyk receptu podľa písmen, ktoré iný z našich jazykov nemá; inak jazyk aplikácie. */
export function jazykTextu(text: string, aplikacia: Jazyk): Jazyk {
  const t = text.normalize('NFC').toLowerCase()
  if (/[а-яё]/u.test(t)) return 'ru'
  if (/[řěů]/u.test(t)) return 'cs'
  if (/[ľĺŕ]/u.test(t)) return 'sk'
  return aplikacia
}
