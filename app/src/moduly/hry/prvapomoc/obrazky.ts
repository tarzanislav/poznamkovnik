// SPDX-License-Identifier: MPL-2.0
// Maľované obrázky krokov prvej pomoci (hárky 105 až 120) a značky, ktoré na ne kreslí aplikácia. Kľúč je `<situácia>-<krok>`.
// Na obrázkoch nie je žiadne písmo ani šípka: číslo na telefóne závisí od jazyka a jednotky od písma. Plocha je 300 × 200.

import NA_SPODKU from '../kroky/dole.json'
import type { ObsahMalby } from '../kroky/malba'
import { bublina, F, fajka, kruh, pocet, sipka, type Tvar, zakaz } from '../kroky/tvary'
import { obrazokHry } from '../obrazky'

interface Maluj {
  /** Mená obrázkov `hra-pomoc-<meno>.webp`; bez nich má obrázok meno kroku. */
  readonly o?: readonly string[]
  readonly z?: (cislo: string) => readonly Tvar[]
}

const hodiny = (x: number, y: number, t: string, r = 27): Tvar[] => [{ d: kruh(x + 1, y + 3, r + 1), f: '#2a2145', o: 0.2 }, { d: kruh(x, y, r), f: F.biela, s: F.tmava, w: 3.5 }, { d: `M${x} ${y - r + 4}v5M${x} ${y + r - 4}v-5`, s: F.siva, w: 2.5 }, { t, x, y: y + 5, v: t.length > 4 ? 14 : 16.5, f: F.tmava }]
const stitok = (x: number, y: number, t: string, f: string = F.cervena): Tvar[] => {
  const w = t.length * 4.2 + 1
  return [{ d: `M${x - w} ${y - 12}h${2 * w}a12 12 0 0 1 0 24h${-2 * w}a12 12 0 0 1 0-24Z`, f, s: F.biela, w: 2.5 }, { t, x, y: y + 6, v: 16.5, f: F.biela }]
}
/** Číslo na displeji telefónu, ktorý je na obrázku trochu naklonený. */
const displej = (cislo: string): Tvar[] => [{ d: 'M-24-13h48a7 7 0 0 1 7 7v12a7 7 0 0 1-7 7h-48a7 7 0 0 1-7-7v-12a7 7 0 0 1 7-7Z', f: F.biela, m: 'translate(210 62) rotate(-3)' }, { t: cislo, x: 0, y: 8.5, v: 24, f: F.tmava, m: 'translate(210 62) rotate(-3)' }]
const volaj: Maluj = { o: ['telefon'], z: displej }
const cifernik = (x: number, y: number, r: number): Tvar[] => [{ d: kruh(x + 1, y + 3, r + 1), f: '#2a2145', o: 0.2 }, { d: kruh(x, y, r), f: F.biela, s: F.tmava, w: 5 }, { d: `M${x} ${y - r + 7}v6M${x} ${y + r - 7}v-6M${x - r + 7} ${y}h6M${x + r - 7} ${y}h-6`, s: F.siva, w: 3.5 }, { d: `M${x} ${y - r * 0.55}V${y}L${x + r * 0.42} ${y + r * 0.24}`, s: F.tmava, w: 5 }]
const otaznik = (x = 276, y = 32, f: string = F.modra): Tvar[] => pocet(x, y, '?', f, 22)
const striedaj: Maluj['z'] = () => [...pocet(40, 30, '5×', F.cervena, 21), ...pocet(260, 30, '5×', F.modra, 21), ...sipka([[112, 22], [150, 8], [188, 22]], F.tmava, 5), ...sipka([[188, 182], [150, 196], [112, 182]], F.tmava, 5)]
const dych: Maluj = { o: ['nereaguje-dych'], z: () => hodiny(264, 42, '10 s', 34) }

export const MALBY: Readonly<Record<string, Maluj>> = {
  'nereaguje-bezpecie': {},
  'nereaguje-oslov': { z: () => bublina(40, 40, '?') },
  'nereaguje-volaj': volaj,
  'nereaguje-dych': dych,
  'vek-kto': {},
  'vekvoda-kto': { o: ['vek-kto'] },
  'kpr-topenie': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'kpr-ruky': {},
  'kpr-stlac': { z: () => [...sipka([[184, 26], [184, 78]], F.cervena, 6), ...stitok(243, 52, '5–6 cm')] },
  'kpr-rytmus': { o: ['kpr-stlac'] },
  'kprdieta-vdychy': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'kprdieta-ruky': {},
  'kprdieta-stlac': { z: () => [...sipka([[204, 26], [204, 78]], F.cervena, 6), ...stitok(244, 52, '1/3')] },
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
  'dusenie-chrbat': { z: () => pocet(274, 32, '5×', F.cervena, 23) },
  'dusenie-brucho': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'dusenie-striedaj': { o: ['dusenie-chrbat', 'dusenie-brucho'], z: striedaj },
  'dusenie-lekar': {},
  'kasle-povzbud': { z: () => fajka(150, 30, 20) },
  'dojca-kasli': { z: () => otaznik() },
  'dojca-volaj': volaj,
  'dojca-poloha': {},
  'dojca-chrbat': { z: () => pocet(262, 36, '5×', F.cervena, 23) },
  'dojca-hrudnik': { z: () => pocet(262, 36, '5×', F.modra, 23) },
  'dojca-striedaj': { o: ['dojca-chrbat', 'dojca-hrudnik'], z: striedaj },
  'dojca-lekar': {},
  'krvacanie-tlac': {},
  'krvacanie-volaj': volaj,
  'krvacanie-drz': { o: ['krvacanie-tlac'], z: () => otaznik(268, 34, F.cervena) },
  'krvacanie-skrtidlo': { z: () => [{ d: 'M67 164v10M67 169H95M95 164v10', s: F.biela, w: 7 }, { d: 'M67 164v10M67 169H95M95 164v10', s: F.cervena, w: 3.5 }, ...stitok(150, 178, '5–7 cm')] },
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
  'mrtvica-cas': { o: ['telefon'], z: () => cifernik(84, 62, 46) },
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
  'nos-nie': { z: () => [...zakaz(68, 106, 50), ...zakaz(208, 82, 54)] },
  'nos-volaj': volaj,
  'nos-potom': { z: () => hodiny(262, 40, '24 h', 29) },
}

/** Obrázok na kartičke situácie. */
export const ZNAKY: Readonly<Record<string, string>> = { nereaguje: 'kpr-stlac', stabilizovana: 'stabilizovana-hlava', dusenie: 'dusenie-chrbat', dojca: 'dojca-chrbat', krvacanie: 'krvacanie-tlac', topenie: 'topenie-nechod', popalenina: 'popalenina-chlad', mrtvica: 'mrtvica-tvar', infarkt: 'infarkt-bolest', odpadnutie: 'odpadnutie-lahni', teplo: 'teplo-ako', nos: 'nos-stlac' }

/** Obrázok kroku. Všetky stráži hry-malby.test.ts; keby sa niektorý nestiahol, ostane text. */
export function malba(id: string, cislo: string): ObsahMalby {
  const m = MALBY[id] ?? {}
  const adresy = (m.o ?? [id]).map((x) => obrazokHry(`pomoc-${x}`) ?? '')
  return { obrazky: adresy, dole: adresy.length === 1 && NA_SPODKU.includes(m.o?.[0] ?? id), znacky: m.z?.(cislo) ?? [] }
}
/** Všetky obrázky prvej pomoci. Stiahnu sa hneď pri prvom otvorení: v núdzi nemusí byť signál. */
export const vsetkyMalby = (): readonly string[] => [...new Set(Object.keys(MALBY).flatMap((id) => malba(id, '112').obrazky))]
