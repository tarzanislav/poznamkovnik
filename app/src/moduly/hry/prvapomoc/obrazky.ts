// SPDX-License-Identifier: MPL-2.0
// Maľované obrázky krokov prvej pomoci (hárky 105 až 120) a značky, ktoré na ne kreslí aplikácia. Kľúč je `<situácia>-<krok>`.
// Na obrázkoch nie je žiadne písmo ani šípka: číslo na telefóne závisí od jazyka a jednotky od písma. Plocha je 300 × 200.

import type { ObsahMalby } from '../kroky/malba'
import { bublina, F, fajka, kruh, pocet, sipka, type Tvar, zakaz } from '../kroky/tvary'
import { obrazok, obrazokHry } from '../obrazky'

interface Maluj {
  /** Mená obrázkov `hra-pomoc-<meno>.webp`; bez nich má obrázok meno kroku. */
  readonly o?: readonly string[]
  readonly z?: (cislo: string) => readonly Tvar[]
}

const hodiny = (x: number, y: number, t: string, r = 27): Tvar[] => [{ d: kruh(x + 1, y + 3, r + 1), f: '#2a2145', o: 0.2 }, { d: kruh(x, y, r), f: F.biela, s: F.tmava, w: 3.5 }, { d: `M${x} ${y - r + 4}v5M${x} ${y + r - 4}v-5`, s: F.siva, w: 2.5 }, { t, x, y: y + 5, v: t.length > 4 ? 14 : 16.5, f: F.tmava }]
const stitok = (x: number, y: number, t: string, f: string = F.cervena): Tvar[] => {
  const w = t.length * 5.4 + 10
  return [{ d: `M${x - w} ${y - 12}h${2 * w}a12 12 0 0 1 0 24h${-2 * w}a12 12 0 0 1 0-24Z`, f, s: F.biela, w: 2.5 }, { t, x, y: y + 6, v: 17, f: F.biela }]
}
const volaj: Maluj = { o: ['telefon'], z: (cislo) => stitok(150, 62, cislo) }
const otaznik = (x = 262, y = 36, f: string = F.modra): Tvar[] => pocet(x, y, '?', f, 22)
const striedaj: Maluj['z'] = () => [...pocet(40, 30, '5×', F.cervena, 21), ...pocet(260, 30, '5×', F.modra, 21), ...sipka([[112, 22], [150, 8], [188, 22]], F.tmava, 5), ...sipka([[188, 182], [150, 196], [112, 182]], F.tmava, 5)]
const dych: Maluj = { o: ['nereaguje-dych'], z: () => hodiny(262, 38, '10 s') }

export const MALBY: Readonly<Record<string, Maluj>> = {
  'nereaguje-bezpecie': {},
  'nereaguje-oslov': { z: () => bublina(40, 40, '?') },
  'nereaguje-volaj': volaj,
  'nereaguje-dych': dych,
  'vek-kto': {},
  'vekvoda-kto': { o: ['vek-kto'] },
  'kpr-topenie': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'kpr-ruky': {},
  'kpr-stlac': { z: () => [...sipka([[40, 44], [40, 96]], F.cervena, 6), ...stitok(52, 22, '5–6 cm')] },
  'kpr-rytmus': { o: ['kpr-stlac'] },
  'kprdieta-vdychy': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'kprdieta-ruky': {},
  'kprdieta-stlac': { z: () => [...sipka([[40, 44], [40, 96]], F.cervena, 6), ...stitok(40, 22, '1/3')] },
  'kprdieta-rytmus': { o: ['kprdieta-stlac'] },
  'kprdojca-vdychy': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'kprdojca-palce': {},
  'kprdojca-rytmus': { o: ['kprdojca-palce'] },
  'aed-aed': {},
  'aed-vyboj': {},
  'aed-dokedy': {},
  'stabilizovana-volaj': volaj,
  'stabilizovana-uraz': { o: ['uraz-nehyb'], z: () => otaznik() },
  'stabilizovana-nohy': {},
  'stabilizovana-blizsia': {},
  'stabilizovana-dalsia': {},
  'stabilizovana-koleno': {},
  'stabilizovana-otoc': {},
  'stabilizovana-hlava': {},
  'stabilizovana-sleduj': {},
  'uraz-nehyb': {},
  'uraz-dych': { o: ['uraz-nehyb'] },
  'dusenie-kasli': { z: () => otaznik() },
  'dusenie-volaj': volaj,
  'dusenie-chrbat': { z: () => pocet(262, 36, '5×', F.cervena, 23) },
  'dusenie-brucho': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'dusenie-striedaj': { o: ['dusenie-chrbat', 'dusenie-brucho'], z: striedaj },
  'dusenie-lekar': {},
  'kasle-povzbud': { z: () => fajka(262, 36, 21) },
  'dojca-kasli': { z: () => otaznik() },
  'dojca-volaj': volaj,
  'dojca-poloha': {},
  'dojca-chrbat': { z: () => pocet(262, 36, '5×', F.cervena, 23) },
  'dojca-hrudnik': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'dojca-striedaj': { o: ['dojca-chrbat', 'dojca-hrudnik'], z: striedaj },
  'dojca-lekar': {},
  'krvacanie-tlac': {},
  'krvacanie-volaj': volaj,
  'krvacanie-drz': { o: ['krvacanie-tlac'], z: () => otaznik(262, 36, F.cervena) },
  'krvacanie-skrtidlo': { z: () => stitok(150, 24, '5–7 cm') },
  'krvacanie-obvaz': {},
  'krvacanie-teplo': {},
  'tlacdalej-tlac': {},
  'hrudrana-nechaj': {},
  'topenie-nechod': {},
  'topenie-dych': dych,
  'topenie-teplo': { o: ['krvacanie-teplo'] },
  'popalenina-prec': {},
  'popalenina-volaj': volaj,
  'popalenina-chlad': { z: () => hodiny(40, 40, '20 min', 31) },
  'popalenina-prstene': {},
  'popalenina-nie': { z: () => [...zakaz(52, 100, 44), ...zakaz(150, 100, 44), ...zakaz(248, 100, 44)] },
  'popalenina-prikry': {},
  'mrtvica-volaj': volaj,
  'mrtvica-tvar': {},
  'mrtvica-ruky': {},
  'mrtvica-rec': {},
  'mrtvica-ine': {},
  'mrtvica-cas': { o: ['symbol-hodiny'] },
  'mrtvica-poloz': {},
  'mrtvica-sleduj': { o: ['infarkt-posad'] },
  'infarkt-bolest': {},
  'infarkt-kam': {},
  'infarkt-posad': {},
  'infarkt-sleduj': { o: ['infarkt-posad'] },
  'odpadnutie-ako': { o: ['nereaguje-oslov'], z: () => bublina(40, 40, '?') },
  'odpadnutie-lahni': {},
  'odpadnutie-vstat': { o: ['mrtvica-poloz'] },
  'odpadnutie-volaj': volaj,
  'teplo-ako': { z: () => otaznik(40) },
  'teplo-tien': {},
  'teplo-voda': {},
  'upal-volaj': volaj,
  'upal-chlad': {},
  'nos-predklon': {},
  'nos-stlac': { z: () => hodiny(262, 40, '10 min', 31) },
  'nos-nie': { z: () => [...zakaz(75, 100, 58), ...zakaz(225, 100, 58)] },
  'nos-volaj': volaj,
  'nos-potom': { z: () => hodiny(262, 40, '24 h', 29) },
}

/** Adresy obrázkov kroku; `undefined`, kým nejaký chýba. */
export function malba(id: string, cislo: string): ObsahMalby | undefined {
  const m = MALBY[id]
  if (!m) return undefined
  const adresy = (m.o ?? [id]).map((x) => (x.startsWith('symbol-') ? obrazok(x) : obrazokHry(`pomoc-${x}`)))
  return adresy.every((a): a is string => !!a) ? { obrazky: adresy, znacky: m.z?.(cislo) ?? [] } : undefined
}
/** Všetky obrázky prvej pomoci. Stiahnu sa hneď pri prvom otvorení: v núdzi nemusí byť signál. */
export const vsetkyMalby = (): readonly string[] => [...new Set(Object.keys(MALBY).flatMap((id) => malba(id, '112')?.obrazky ?? []))]
