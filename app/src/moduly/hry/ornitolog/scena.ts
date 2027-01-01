// SPDX-License-Identifier: MPL-2.0
// Život v krajine: kto si kam sadne, kedy zobne, otočí hlavu, preletí alebo zakrúži. Len čísla; kreslenie je v Pozorovanie.svelte.

import { cele, type Nahoda, zamiesaj } from '../nahoda'
import { ktoJeTu, type IdVtaka, type Miesto, type Obdobie, type Prostredie, type Vtak, vtakId } from './vtaky'

/** Miesto v krajine, kde môže byť vták. Súradnice sú v jednotkách krajiny, `y` je pod nohami. */
export interface Bidlo {
  readonly druh: Miesto
  readonly x: number
  readonly y: number
  /** Ako ďaleko to je: 0 blízko, 1 v diaľke. Podľa toho sa zaostruje. */
  readonly dialka: number
  readonly mier?: number
  /** Kam sa smie posúvať doľava a doprava (na kmeni hore a dolu). */
  readonly volno?: number
  /** Pevný smer pohľadu; inak si vyberie. */
  readonly doprava?: boolean
  /** Veľkí vtáci sem nesadajú. */
  readonly lenMale?: boolean
  readonly lenVelke?: boolean
  /** Len pre tento druh (dutina sovy). */
  readonly pre?: IdVtaka
}
type Cinnost = 'pokoj' | 'zobe' | 'skok' | 'let' | 'kruzi' | 'plava' | 'bubnuje' | 'lezie' | 'ulovi'
export interface ZivyVtak {
  readonly v: Vtak
  /** Poradie miesta v zozname bidiel. */
  miesto: number
  x: number
  y: number
  dialka: number
  mier: number
  doprava: boolean
  cinnost: Cinnost
  /** Koľko sekúnd už činnosť trvá a koľko potrvá. */
  t: number
  dlzka: number
  od: readonly [number, number]
  kam: readonly [number, number]
  /** Otočenie hlavy a tela v stupňoch, kam sa hlava otáča, mávnutie −1 až 1. */
  hlava: number
  ciel: number
  telo: number
  posunX: number
  posunY: number
  mach: number
  plachti: boolean
  faza: number
}
/** Veľkosť tela v krajine: rozdiely medzi vrabcom a labuťou sú zmenšené, aby sa na obrazovku zmestili obaja. */
export const velkostVKrajine = (v: Vtak): number => 33 * (v.cm / 15) ** 0.42
const MALY = 26
/** Sovy cez deň spia na svojom mieste. */
const NOCNI: readonly IdVtaka[] = ['sova', 'vyr']

export const pasuje = (v: Vtak, p: Prostredie, b: Bidlo): boolean =>
  (v.kde.find(([x]) => x === p)?.slice(1).includes(b.druh) ?? false) && (!b.pre || b.pre === v.id) && !(b.lenMale && v.cm > MALY) && !(b.lenVelke && v.cm <= MALY) && !(NOCNI.includes(v.id) && b.pre !== v.id)

const novyPokoj = (n: Nahoda): number => 0.8 + n() * 2.6

/** Rozsadí vtákov na voľné miesta; každý druh je tu raz, najprv tí, ktorých človek ešte nemá. */
export function rozsad(p: Prostredie, o: Obdobie, bidla: readonly Bidlo[], kolko: number, mam: (id: IdVtaka) => boolean, n: Nahoda): ZivyVtak[] {
  const poradie = zamiesaj(ktoJeTu(p, o), n).sort((a, b) => Number(mam(a.id)) - Number(mam(b.id)))
  const volne = new Set(bidla.keys())
  const von: ZivyVtak[] = []
  for (const v of poradie) {
    if (von.length >= kolko) break
    const kde = zamiesaj([...volne].filter((i) => pasuje(v, p, bidla[i]!)), n)[0]
    if (kde === undefined) continue
    volne.delete(kde)
    const b = bidla[kde]!
    const vObloha = b.druh === 'obloha'
    von.push({
      v, miesto: kde, x: b.x, y: b.y, dialka: b.dialka, mier: b.mier ?? 1, doprava: b.doprava ?? n() > 0.5, cinnost: vObloha ? 'kruzi' : b.druh === 'hladina' ? 'plava' : 'pokoj',
      t: n() * 2, dlzka: vObloha || b.druh === 'hladina' ? 1e9 : novyPokoj(n), od: [b.x, b.y], kam: [b.x, b.y], hlava: 0, ciel: 0, telo: 0, posunX: 0, posunY: 0, mach: 0, plachti: false, faza: n() * 20,
    })
  }
  return von
}

const PLACHTARI: readonly IdVtaka[] = ['mysiak', 'orol', 'sokol', 'bocian']
const hladko = (t: number): number => t * t * (3 - 2 * t)

/** Posunie jedného vtáka o `dt` sekúnd. `pokojne` je, keď ho človek práve pozoruje: vtedy neodletí. */
export function krok(z: ZivyVtak, vsetci: readonly ZivyVtak[], bidla: readonly Bidlo[], p: Prostredie, dt: number, pokojne: boolean, n: Nahoda): void {
  z.t += dt
  z.faza += dt
  const b = bidla[z.miesto]!
  z.hlava += (z.ciel - z.hlava) * Math.min(1, dt * 9)
  if (z.cinnost === 'kruzi') {
    z.plachti = PLACHTARI.includes(z.v.id)
    const r = b.volno ?? 60
    const [stary, staryY] = [z.x, z.y]
    if (z.v.id === 'skovranok') {
      // Škovránok stojí vo vzduchu, trepoce a spieva.
      z.x = b.x + Math.sin(z.faza * 0.5) * r * 0.22
      z.y = b.y + Math.sin(z.faza * 0.9) * 7
      z.mach = Math.sin(z.faza * 26)
    } else {
      const w = z.plachti ? 0.34 : 1.15
      z.x = b.x + Math.cos(z.faza * w) * r
      z.y = b.y + Math.sin(z.faza * w * (z.plachti ? 1 : 2)) * r * (z.plachti ? 0.24 : 0.3)
      z.mach = z.plachti ? Math.sin(z.faza * 0.8) : Math.sin(z.faza * (z.faza % 2.4 < 1.5 ? 20 : 3))
    }
    if (Math.abs(z.x - stary) > 0.005) z.doprava = z.x > stary
    z.telo = Math.max(-16, Math.min(16, ((z.y - staryY) / Math.max(0.01, Math.abs(z.x - stary))) * 20)) * (z.doprava ? 1 : -1) * (z.plachti ? 0.4 : 0.8)
    return
  }
  if (z.cinnost === 'plava') {
    const r = b.volno ?? 40
    const w = 0.16
    const stary = z.x
    z.x = b.x + Math.sin(z.faza * w) * r
    z.y = b.y + Math.sin(z.faza * 1.4) * 0.5
    if (Math.abs(z.x - stary) > 0.0005) z.doprava = z.x > stary
    const c = z.faza % 9
    // Kačica si občas ponorí hlavu, labuť skloní krk.
    z.ciel = c > 7.4 && c < 8.6 ? (z.v.id === 'labut' ? -34 : -58) : Math.sin(z.faza * 0.7) * 5
    return
  }
  if (z.t >= z.dlzka) {
    z.t = 0
    if (z.cinnost !== 'pokoj') {
      if (z.cinnost === 'let') {
        const c = bidla[z.miesto]!
        ;[z.x, z.y, z.dialka, z.mier] = [z.kam[0], z.kam[1], c.dialka, c.mier ?? 1]
        if (c.doprava !== undefined) z.doprava = c.doprava
      }
      z.cinnost = 'pokoj'
      z.posunX = z.posunY = z.telo = z.mach = 0
      z.ciel = 0
      z.dlzka = novyPokoj(n)
      return
    }
    const r = n()
    if (!pokojne && r < 0.16) {
      const volne = bidla.map((_, i) => i).filter((i) => bidla[i]!.druh !== 'obloha' && bidla[i]!.druh !== 'hladina' && pasuje(z.v, p, bidla[i]!) && !vsetci.some((x) => x.miesto === i))
      const kam = volne[cele(volne.length, n)]
      if (kam !== undefined) {
        const c = bidla[kam]!
        z.cinnost = 'let'
        z.miesto = kam
        z.od = [z.x, z.y]
        z.kam = [c.x, c.y]
        z.dlzka = 0.7 + Math.hypot(c.x - z.x, c.y - z.y) / 210
        z.doprava = c.x > z.x
        z.ciel = 0
        return
      }
    }
    if (b.druh === 'kmen' || b.druh === 'kmenDolu') {
      z.cinnost = r < 0.55 && b.druh === 'kmen' ? 'bubnuje' : 'lezie'
      z.dlzka = z.cinnost === 'bubnuje' ? 0.9 : 0.8
      z.od = [z.x, z.y]
      const v = b.volno ?? 24
      z.kam = [z.x, Math.max(b.y - v, Math.min(b.y + v, z.y + (n() > 0.5 ? 1 : -1) * (10 + n() * 12)))]
      return
    }
    if (b.druh === 'plytcina') {
      z.cinnost = r < 0.4 ? 'ulovi' : 'pokoj'
      z.dlzka = z.cinnost === 'ulovi' ? 1.1 : novyPokoj(n)
      z.ciel = z.cinnost === 'ulovi' ? 0 : n() * 16 - 8
      return
    }
    if ((b.druh === 'zem' || b.druh === 'krmidlo') && r < 0.6) {
      z.cinnost = 'zobe'
      z.dlzka = 0.9
      return
    }
    if (b.volno && r < 0.78) {
      z.cinnost = 'skok'
      z.od = [z.x, z.y]
      const x = Math.max(b.x - b.volno, Math.min(b.x + b.volno, z.x + (n() > 0.5 ? 1 : -1) * (8 + n() * 16)))
      z.kam = [x, b.y]
      z.dlzka = 0.32
      if (b.doprava === undefined && Math.abs(x - z.x) > 1) z.doprava = x > z.x
      return
    }
    z.ciel = (n() * 2 - 1) * 14
    z.dlzka = novyPokoj(n)
    return
  }
  const t = Math.min(1, z.t / z.dlzka)
  if (z.cinnost === 'let') {
    const q = hladko(t)
    const [dx, dy] = [z.kam[0] - z.od[0], z.kam[1] - z.od[1]]
    z.x = z.od[0] + dx * q
    z.y = z.od[1] + dy * q - Math.sin(Math.PI * t) * (14 + Math.hypot(dx, dy) * 0.12)
    z.mach = Math.sin(z.faza * (z.v.cm > 40 ? 11 : 22))
    z.telo = Math.sin(Math.PI * t) * 4
  } else if (z.cinnost === 'skok') {
    z.x = z.od[0] + (z.kam[0] - z.od[0]) * t
    z.y = z.od[1] + (z.kam[1] - z.od[1]) * t - Math.sin(Math.PI * t) * 5
  } else if (z.cinnost === 'zobe') {
    // Skloní sa, dvakrát zobne a zdvihne hlavu.
    const q = Math.sin(Math.PI * Math.min(1, t * 1.15))
    const klov = t > 0.3 && t < 0.7 ? Math.abs(Math.sin((t - 0.3) * Math.PI * 5)) : 0
    z.telo = -24 * q - klov * 7
    z.ciel = z.hlava = -34 * q - klov * 14
    z.posunX = -4 * q
    z.posunY = 9 * q
  } else if (z.cinnost === 'bubnuje') {
    const uder = t < 0.72 ? Math.max(0, Math.sin(z.t * 75)) : 0
    z.posunX = 5 - uder * 9
    z.hlava = z.ciel = uder * 4
  } else if (z.cinnost === 'lezie') {
    z.y = z.od[1] + (z.kam[1] - z.od[1]) * (Math.floor(t * 3) / 3 + hladko((t * 3) % 1) / 3)
  } else if (z.cinnost === 'ulovi') {
    const q = t < 0.5 ? (t * 2) ** 3 : 1 - hladko((t - 0.5) * 2)
    z.ciel = z.hlava = -62 * q
    z.posunX = -8 * q
    z.posunY = 10 * q
  }
}

/** Vták najbližšie k stredu výhľadu; `dosah` je v jednotkách krajiny. */
export function vyhlad(vtaky: readonly ZivyVtak[], x: number, y: number, dosah: number): ZivyVtak | undefined {
  let [naj, kto]: [number, ZivyVtak | undefined] = [dosah, undefined]
  for (const z of vtaky) {
    const d = Math.hypot(z.x - x, stred(z) - y)
    if (d < naj) [naj, kto] = [d, z]
  }
  return kto
}
const VYSOKI: readonly IdVtaka[] = ['volavka', 'bocian']
/** Výška stredu tela nad nohami; pri dlhonohých vyššie, aby bola vo výhľade aj hlava. */
export const stred = (z: ZivyVtak): number => z.y - (z.cinnost === 'kruzi' || z.cinnost === 'let' || z.cinnost === 'lezie' || z.cinnost === 'bubnuje' ? 0 : velkostVKrajine(z.v) * z.mier * (z.v.id === 'labut' ? 0.34 : z.cinnost === 'plava' ? 0.16 : VYSOKI.includes(z.v.id) ? 0.56 : z.v.cm > 30 && z.v.id !== 'straka' && z.v.id !== 'sojka' && z.v.id !== 'kukucka' ? 0.5 : 0.36))
/** Rozostrenie v bodoch: 0 je ostro. */
export const rozostrenie = (ostrost: number, dialka: number): number => Math.max(0, Math.abs(ostrost - dialka) - 0.045) * 22
export const jeOstre = (ostrost: number, dialka: number): boolean => rozostrenie(ostrost, dialka) < 0.7

/** Tri mená na výber: správne a dva druhy, ktoré tu teraz naozaj môžu byť. */
export function moznosti(id: IdVtaka, p: Prostredie, o: Obdobie, n: Nahoda): readonly IdVtaka[] {
  const ine = zamiesaj(ktoJeTu(p, o).filter((v) => v.id !== id), n).map((v) => v.id)
  const navyse = zamiesaj(['sojka', 'drozd', 'straka', 'kacica'].filter((x) => x !== id && !ine.includes(x as IdVtaka)), n) as IdVtaka[]
  return zamiesaj([id, ...[...ine, ...navyse].slice(0, 2)], n)
}
export { vtakId }
