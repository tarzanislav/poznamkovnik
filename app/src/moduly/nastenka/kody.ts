// SPDX-License-Identifier: MPL-2.0
//
// Čiarové kódy vernostných kariet: EAN-13, EAN-8 a Code 128. Výsledok sú striedavé šírky čiar a medzier, prvá je čiara.

import type { TypKodu } from '@poznamkovnik/jadro'

const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112']
/** Ktoré z ľavých číslic EAN-13 majú zrkadlový tvar; hovorí o tom prvá číslica. */
const PARITA = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
const zrkadlo = (s: string): string => [...s].reverse().join('')

/** Sedí kontrolná číslica? */
export const platnyEan = (cislo: string): boolean => {
  const c = [...cislo].map(Number)
  const suma = c.slice(0, -1).reverse().reduce((s, x, i) => s + x * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (suma % 10)) % 10 === c.at(-1)
}

const CODE128 =
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(
    ' ',
  )
const [CODE_C, CODE_B, START_B, START_C, STOP] = [99, 100, 104, 105, 106]

function code128(text: string): string {
  const v: number[] = []
  let c = false
  for (let i = 0; i < text.length; ) {
    // Dvojice číslic idú úsporným zápisom, ale len keď sa prepnutie oplatí.
    const cislic = /^\d*/u.exec(text.slice(i))![0].length
    const chceC: boolean = c ? cislic >= 2 : cislic >= 4 && (cislic % 2 === 0 || i > 0)
    if (chceC !== c || v.length === 0) {
      v.push(v.length === 0 ? (chceC ? START_C : START_B) : chceC ? CODE_C : CODE_B)
      c = chceC
    }
    if (c) {
      v.push(Number(text.slice(i, i + 2)))
      i += 2
    } else v.push(text.charCodeAt(i++) - 32)
  }
  const kontrola = v.reduce((s, x, i) => s + x * Math.max(1, i), 0) % 103
  return [...v, kontrola, STOP].map((x) => CODE128[x]!).join('')
}

/** Šírky čiar a medzier; `undefined`, keď sa text do kódu nedá. */
export function ciary(text: string, typ: Exclude<TypKodu, 'qr'>): readonly number[] | undefined {
  let s: string
  if (typ === 'code128') {
    if (!/^[\x20-\x7e]{1,60}$/u.test(text)) return undefined
    s = code128(text)
  } else {
    const dlzka = typ === 'ean13' ? 13 : 8
    if (!new RegExp(`^\\d{${dlzka}}$`, 'u').test(text) || !platnyEan(text)) return undefined
    const c = [...text].map(Number)
    const parita = typ === 'ean13' ? PARITA[c[0]!]! : 'LLLL'
    const lave = typ === 'ean13' ? c.slice(1, 7) : c.slice(0, 4)
    const prave = typ === 'ean13' ? c.slice(7) : c.slice(4)
    s = `111${lave.map((x, i) => (parita[i] === 'G' ? zrkadlo(L[x]!) : L[x]!)).join('')}11111${prave.map((x) => L[x]!).join('')}111`
  }
  return [...s].map(Number)
}

/** Najvhodnejší kód pre ručne napísané číslo alebo text. */
export function typKodu(text: string): TypKodu {
  const t = text.trim()
  if (/^\d{13}$/u.test(t) && platnyEan(t)) return 'ean13'
  if (/^\d{8}$/u.test(t) && platnyEan(t)) return 'ean8'
  return /^[\x21-\x7e]{4,24}$/u.test(t) && /\d/u.test(t) && !/:/u.test(t) ? 'code128' : 'qr'
}
