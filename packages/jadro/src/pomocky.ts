// SPDX-License-Identifier: MPL-2.0
import type { Id } from './rozhranie'

/** UUIDv7 ako text: čas v ms a 74 náhodných bitov. */
export function noveId(teraz: number = Date.now()): Id {
  const b = crypto.getRandomValues(new Uint8Array(16))
  let t = Math.max(0, Math.floor(teraz))
  for (let i = 5; i >= 0; i--) {
    b[i] = t % 256
    t = Math.floor(t / 256)
  }
  b[6] = (b[6]! & 0x0f) | 0x70
  b[8] = (b[8]! & 0x3f) | 0x80
  let h = ''
  for (const x of b) h += x.toString(16).padStart(2, '0')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Bez diakritiky, malými písmenami, bez okrajových a zdvojených medzier. Kľúč pre `Zoznamy.zapamataj`. */
export function normalizujNazov(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/\s+/gu, ' ')
    .trim()
}

const CIFRY = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/**
 * Zlomkový index pre pole `poradie`: text, ktorý sa radí medzi `pred` a `po`
 * (porovnáva sa po znakoch, `a < b`). Bez `pred` na začiatok, bez `po` na koniec.
 */
export function poradieMedzi(pred?: string, po?: string): string {
  const a = pred ?? ''
  // Dve zariadenia offline môžu dať dvom záznamom rovnaké poradie; vtedy ide nový za obe.
  const b = po !== undefined && a < po ? po : undefined
  let vysledok = ''
  let horna = b !== undefined
  for (let i = 0; ; i++) {
    if (horna && i >= b!.length) horna = false // len pri cudzom kľúči s nulami na konci
    const da = i < a.length ? CIFRY.indexOf(a[i]!) : 0
    const db = horna ? CIFRY.indexOf(b![i]!) : CIFRY.length
    if (da < 0 || db < 0) throw new RangeError('poradieMedzi: neznámy znak')
    if (db - da > 1) {
      // Pri pridávaní na koniec stačí malý krok, aby texty zbytočne nerástli.
      const stred = horna ? Math.floor((da + db) / 2) : Math.min(da + 4, CIFRY.length - 1)
      return vysledok + CIFRY[stred]!
    }
    vysledok += CIFRY[da]!
    if (da < db) horna = false
  }
}
