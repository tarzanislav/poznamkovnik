// SPDX-License-Identifier: MPL-2.0
// Prepočet surovín na iný počet porcií. Pravidlá sú v docs/rozhodnutia/0012-recepty.md: kusy na celé číslo, gramy nad 100 na
// desiatky, lyžice na polovice, nikdy na nulu. Pôvodný počet porcií ukáže presne to, čo človek napísal.

import type { Surovina } from '@poznamkovnik/jadro'
import { naText } from './jednotky'

type Miera = Pick<Surovina, 'mnozstvo' | 'mnozstvo_do' | 'jednotka'>

/** Zaokrúhli na násobok kroku, najmenej na jeden krok. */
const na = (n: number, krok: number): number => Math.max(krok, Math.round(n / krok + 1e-9) * krok)

/** Gramy a mililitre: 340 → 340, 57 → 55, 13 → 13, 0,4 → 0,5. */
const drobne = (n: number): number => (n > 100 ? na(n, 10) : n >= 20 ? na(n, 5) : n >= 1 ? na(n, 1) : na(n, 0.5))

const TRETINY = [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1]
/** Hrnček má v kuchyni aj tretiny a štvrtiny. */
function hrncek(n: number): number {
  if (n >= 3) return na(n, 0.5)
  const cele = Math.floor(n + 1e-9)
  const zvysok = n - cele
  if (cele > 0 && zvysok < 1 / 8) return cele
  return cele + TRETINY.reduce((a, b) => (Math.abs(b - zvysok) < Math.abs(a - zvysok) - 1e-9 ? b : a))
}

type Vysledok = readonly [mnozstvo: number, jednotka: string | undefined]

/** Metrické miery sa zaokrúhľujú v gramoch a mililitroch a vrátia sa v tej, ktorá sa číta najlepšie. */
function metricke(vMalej: number, mala: 'g' | 'ml', povodna: string): Vysledok {
  const n = drobne(vMalej)
  const [velka, stredna, nasobok] = mala === 'g' ? (['kg', 'dkg', 10] as const) : (['l', 'dl', 100] as const)
  if (povodna === stredna && n >= nasobok / 2 && n < 1000) return [na(vMalej / nasobok, vMalej >= 10 * nasobok ? 1 : 0.5), stredna]
  return n >= 1000 ? [Math.round(n / 10) / 100, velka] : [n, mala]
}

/** Jedno množstvo krát `krat`. `polovice`: v recepte je pol kusa, takže polovica dáva zmysel aj po prepočte. */
function jedno(povodne: number, krat: number, jednotka: string | undefined, polovice: boolean): Vysledok {
  const n = povodne * krat
  switch (jednotka) {
    case 'g':
    case 'ml':
      return metricke(n, jednotka, jednotka)
    case 'dkg':
      return metricke(n * 10, 'g', 'dkg')
    case 'kg':
      return metricke(n * 1000, 'g', 'kg')
    case 'cl':
      return metricke(n * 10, 'ml', 'cl')
    case 'dl':
      return metricke(n * 100, 'ml', 'dl')
    case 'l':
      return metricke(n * 1000, 'ml', 'l')
    case 'lyzica':
      // Osmina lyžice sa odmerať nedá, čajovou lyžičkou áno: lyžica sú tri.
      return n < 0.4 ? jedno(n * 3, 1, 'lyzicka', false) : [na(n, 0.5), 'lyzica']
    case 'lyzicka':
      return [n < 0.375 ? 0.25 : na(n, 0.5), 'lyzicka']
    case 'hrncek':
    case 'pohar':
      return [hrncek(n), jednotka]
    case 'oz':
    case 'lb':
      return [na(n, n < 3 ? 0.25 : 0.5), jednotka]
    default:
      return [na(n, polovice ? 0.5 : 1), jednotka]
  }
}

/** Množstvo suroviny pre `na_` porcií z receptu na `z` porcií. Štipka a surovina bez čísla ostanú, ako sú. */
export function prepocitaj<T extends Miera>(s: T, z: number, na_: number): T {
  if (z === na_ || s.mnozstvo === undefined || s.jednotka === 'stipka' || !(Number(s.mnozstvo) > 0)) return s
  const [od, do_] = [Number(s.mnozstvo), s.mnozstvo_do === undefined ? undefined : Number(s.mnozstvo_do)]
  const polovice = !Number.isInteger(od)
  const [n, jednotka] = jedno(od, na_ / z, s.jednotka, polovice)
  const horne = do_ === undefined ? undefined : jedno(do_, na_ / z, s.jednotka, polovice)
  // „2 – 3“ sa po zmenšení môže zísť na jednom čísle alebo v dvoch rôznych mierach; vtedy platí len jedno.
  const rozsah = horne !== undefined && horne[1] === jednotka && horne[0] > n
  const { mnozstvo_do: _, ...ostatne } = s
  return { ...ostatne, mnozstvo: naText(n), ...(rozsah ? { mnozstvo_do: naText(horne[0]) } : {}), ...(jednotka === undefined ? {} : { jednotka }) } as T
}

/** Pečie sa? Vtedy sa čas ani veľkosť formy s množstvom úmerne nemenia. */
const PECENIE = /(?<!\p{L})(?:(?:u|vy|za|do)?peč(?!at|iv|eň|ene(?!\p{L}))|(?:u|vy|za)?pecť|rúr[aeuy]|troub|plech|form[aeuy]?(?!\p{L})|bak(?:e|ing)|oven|tin(?!\p{L})|(?:ge|über)?back(?!pulver)|ofen|kuchenform|blech|духовк|выпека|запека|противен|противн|форм[аеуы](?!\p{L}))/iu
export const jePecenie = (kroky: readonly { readonly text: string }[]): boolean => kroky.some((k) => PECENIE.test(k.text))
