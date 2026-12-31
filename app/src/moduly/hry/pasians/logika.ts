// SPDX-License-Identifier: MPL-2.0
// Pasians (klondike): sedem stĺpcov, na nich striedavo červené a čierne nadol, ciele po farbách od esa po kráľa.

import { cervena, farba, hodnota } from '../karty/karty'
import { type Kopa, odkry, type Pravidla, type Presun, presun, type StavKariet, type Volby, vrch } from '../karty/pasians'
import { nahodaZo, type Nahoda, zamiesaj } from '../nahoda'

export const [ZASOBA, ODPAD, CIEL, STOL] = [0, 1, 2, 6] as const
const kolko = (v: Volby) => (v['tahanie'] === 'tri' ? 3 : 1)

function zamiesane(r: Nahoda): StavKariet {
  const karty = zamiesaj(Array.from({ length: 52 }, (_, i) => i), r)
  const kopa = (druh: Kopa['druh'], k: number[] = [], rubom = 0): Kopa => ({ druh, karty: k, rubom })
  const stlpce = Array.from({ length: 7 }, (_, i) => kopa('stol', karty.splice(0, i + 1), i))
  return { tahy: 0, vidno: 0, kopy: [kopa('zasoba', karty, karty.length), kopa('odpad'), kopa('ciel'), kopa('ciel'), kopa('ciel'), kopa('ciel'), ...stlpce] }
}

function smiePolozit(s: StavKariet, { z, od, na }: Presun): boolean {
  const [zdroj, ciel] = [s.kopy[z]!, s.kopy[na]!]
  const [karta, horna] = [zdroj.karty[od]!, vrch(ciel)]
  if (ciel.druh === 'ciel') return od === zdroj.karty.length - 1 && zdroj.druh !== 'ciel' && (horna === undefined ? hodnota(karta) === 0 : farba(horna) === farba(karta) && hodnota(karta) === hodnota(horna) + 1)
  if (ciel.druh !== 'stol') return false
  return horna === undefined ? hodnota(karta) === 12 : cervena(horna) !== cervena(karta) && hodnota(horna) === hodnota(karta) + 1
}

/** Najnižšia hodnota, ktorá na cieľoch ešte chýba, pre danú farbu listu. */
const naCieli = (s: StavKariet, cervene: boolean) => Math.min(...[0, 1, 2, 3].filter((f) => f < 2 === cervene).map((f) => s.kopy.slice(CIEL, STOL).find((k) => k.karty.length > 0 && farba(k.karty[0]!) === f)?.karty.length ?? 0))

function samo(s: StavKariet, vsetko: boolean): Presun | undefined {
  for (const z of [ODPAD, 6, 7, 8, 9, 10, 11, 12]) {
    const k = s.kopy[z]!
    const karta = vrch(k)
    if (karta === undefined) continue
    // Kartu už nikto nebude potrebovať, keď sú na cieľoch všetky nižšie karty opačnej farby.
    if (!vsetko && hodnota(karta) > naCieli(s, !cervena(karta)) + 1) continue
    for (let na = CIEL; na < STOL; na++) if (smiePolozit(s, { z, od: k.karty.length - 1, na })) return { z, od: k.karty.length - 1, na }
  }
  return undefined
}

function zoZasoby(s: StavKariet, v: Volby): StavKariet | undefined {
  const [zasoba, odpad] = [s.kopy[ZASOBA]!, s.kopy[ODPAD]!]
  const n = Math.min(kolko(v), zasoba.karty.length)
  if (n === 0) {
    if (odpad.karty.length === 0) return undefined
    const spat = [...odpad.karty].reverse()
    return { ...s, tahy: s.tahy + 1, vidno: 0, kopy: s.kopy.map((k, i) => (i === ZASOBA ? { ...k, karty: spat, rubom: spat.length } : i === ODPAD ? { ...k, karty: [] } : k)) }
  }
  const nove = zasoba.karty.slice(-n).reverse()
  const ostane = zasoba.karty.slice(0, -n)
  return { ...s, tahy: s.tahy + 1, vidno: n, kopy: s.kopy.map((k, i) => (i === ZASOBA ? { ...k, karty: ostane, rubom: ostane.length } : i === ODPAD ? { ...k, karty: [...k.karty, ...nove] } : k)) }
}

/** Ťah v poradí, v akom ho hľadá skúsený hráč; bez zásoby. */
function tah(s: StavKariet): Presun | undefined {
  const istota = samo(s, false)
  if (istota) return istota
  const skus = (z: number, od: number): Presun | undefined => {
    for (let na = STOL; na < 13; na++) if (na !== z && smiePolozit(s, { z, od, na })) return { z, od, na }
    return undefined
  }
  // Najprv odkrývať najvyššie kopy zakrytých kariet.
  const stlpce = Array.from({ length: 7 }, (_, i) => STOL + i).sort((a, b) => s.kopy[b]!.rubom - s.kopy[a]!.rubom)
  const cakaKral = [ODPAD, ...stlpce].some((z) => {
    const k = s.kopy[z]!
    const karta = z === ODPAD ? vrch(k) : k.karty[k.rubom]
    return karta !== undefined && hodnota(karta) === 12 && (z === ODPAD || k.rubom > 0)
  })
  for (const z of stlpce) {
    const k = s.kopy[z]!
    if (k.karty.length === 0 || (k.rubom === 0 && (hodnota(k.karty[0]!) === 12 || !cakaKral))) continue
    const t = skus(z, k.rubom)
    if (t) return t
  }
  const odpad = s.kopy[ODPAD]!
  if (odpad.karty.length > 0) {
    const t = skus(ODPAD, odpad.karty.length - 1)
    if (t) return t
  }
  return samo(s, true)
}

/** Časť radu sa oplatí presunúť, keď sa tým uvoľní karta na cieľ. */
function podRadom(s: StavKariet): Presun | undefined {
  for (let z = STOL; z < 13; z++) {
    const k = s.kopy[z]!
    for (let od = k.rubom + 1; od < k.karty.length; od++) {
      const pod = k.karty[od - 1]!
      const ciel = s.kopy.slice(CIEL, STOL).some((c) => (c.karty.length === 0 ? hodnota(pod) === 0 : farba(c.karty[0]!) === farba(pod) && c.karty.length === hodnota(pod)))
      if (!ciel) continue
      for (let na = STOL; na < 13; na++) if (na !== z && s.kopy[na]!.karty.length > 0 && smiePolozit(s, { z, od, na })) return { z, od, na }
    }
  }
  return undefined
}

function rada(s: StavKariet, v: Volby): Presun | 'zasoba' | undefined {
  const t = tah(s) ?? podRadom(s)
  if (t) return t
  // Oplatí sa zásoba? Prejde sa celá aj s obrátením, či v nej ešte niečo pasuje.
  let x: StavKariet | undefined = s
  for (let i = 0; i < 60 && x; i++) {
    x = zoZasoby(x, v)
    if (x && tah(x)) return 'zasoba'
  }
  return undefined
}

/** Odohrá rozdanie rozumným spôsobom; vyhralo sa? Hra potom dáva len rozdania, ktoré sa vyhrať dajú. */
export function daSaVyhrat(s: StavKariet, v: Volby): boolean {
  let bezZmeny = 0
  for (let i = 0; i < 600; i++) {
    if (s.kopy.slice(CIEL, STOL).every((k) => k.karty.length === 13)) return true
    const t = tah(s) ?? podRadom(s)
    if (t) {
      s = odkry(presun(s, t))
      bezZmeny = 0
      continue
    }
    const dalej = zoZasoby(s, v)
    if (!dalej || ++bezZmeny > 60) return false
    s = dalej
  }
  return false
}

export const PASIANS: Pravidla = {
  zaciatokCiela: 'A',
  stlpcov: 7,
  miesta: [
    { stlpec: 0, rad: 0 },
    { stlpec: 1, rad: 0, vejar: 'vpravo' },
    ...[3, 4, 5, 6].map((stlpec) => ({ stlpec, rad: 0 as const })),
    ...[0, 1, 2, 3, 4, 5, 6].map((stlpec) => ({ stlpec, rad: 1 as const, vejar: 'dole' as const })),
  ],
  rozdaj(r, v) {
    let s = zamiesane(r)
    for (let i = 0; i < 400 && !daSaVyhrat(s, v); i++) s = zamiesane(nahodaZo(Math.floor(r() * 2 ** 32)))
    return s
  },
  smieVziat: (s, z, od) => {
    const k = s.kopy[z]!
    if (k.druh === 'zasoba' || od >= k.karty.length) return false
    return k.druh === 'stol' ? od >= k.rubom : od === k.karty.length - 1
  },
  smiePolozit,
  poPresune: odkry,
  zoZasoby,
  rada,
  samo,
  dohraSa: (s) => s.kopy.every((k) => (k.druh === 'stol' ? k.rubom === 0 : k.druh === 'ciel' || k.karty.length === 0)),
  vyhra: (s) => s.kopy.every((k) => k.druh === 'ciel' || k.karty.length === 0),
}
