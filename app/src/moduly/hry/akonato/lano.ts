// SPDX-License-Identifier: MPL-2.0
// Lano a uzly. Uzol je krivka a zápis, ktorý prameň ide pri každom krížení navrchu; kríženia si kód nájde sám, a preto skúška
// (hry-akonato.test.ts) vie z kresby vypočítať, či je to naozaj ten uzol, a nie jeho pokazená podoba.

import { type Bod, hladka, kruh, rurka, svetlejsia, tmavsia, type Tvar } from '../kroky/tvary'

export interface Pramen {
  readonly body: readonly Bod[]
  /** Pre každé kríženie v poradí, ako ním prameň prechádza: `n` ide nad, `p` pod. */
  readonly kod: string
  readonly farba: string
  /** Po ktorý bod je už uviazaný; ostatok sa nekreslí. */
  readonly po?: number
}
export interface Krizenie {
  /** Ktorý prameň a kde na ňom (poradie bodu krivky), najprv ten, čo príde skôr. */
  readonly a: readonly [number, number]
  readonly b: readonly [number, number]
  readonly x: number
  readonly y: number
}
const NA_USEK = 14
/** Hladká krivka cez zadané body (Catmull-Rom). */
export function krivka(b: readonly Bod[]): Bod[] {
  const von: Bod[] = []
  for (let i = 0; i < b.length - 1; i++) {
    const [p0, p1, p2, p3] = [b[i - 1] ?? b[i]!, b[i]!, b[i + 1]!, b[i + 2] ?? b[i + 1]!]
    for (let k = 0; k < NA_USEK; k++) {
      const t = k / NA_USEK
      const os = (q: 0 | 1) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t * t * t)
      von.push([os(0), os(1)])
    }
  }
  von.push(b.at(-1)!)
  return von
}
const krizuju = (a: Bod, b: Bod, c: Bod, d: Bod): Bod | undefined => {
  const m = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
  if (Math.abs(m) < 1e-9) return undefined
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / m
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / m
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : undefined
}
/** Všetky miesta, kde sa pramene krížia, aj samy so sebou. */
export function krizenia(k: readonly (readonly Bod[])[]): Krizenie[] {
  const von: Krizenie[] = []
  for (let p = 0; p < k.length; p++)
    for (let q = p; q < k.length; q++)
      for (let i = 0; i < k[p]!.length - 1; i++)
        for (let j = p === q ? i + 2 : 0; j < k[q]!.length - 1; j++) {
          const x = krizuju(k[p]![i]!, k[p]![i + 1]!, k[q]![j]!, k[q]![j + 1]!)
          if (x) von.push({ a: [p, i], b: [q, j], x: x[0], y: x[1] })
        }
  return von
}
/** Pre každý prameň udalosti v poradí: číslo kríženia a či ide navrchu. */
export function udalosti(pramene: readonly Pramen[]): { kedy: number; krizenie: number; nad: boolean }[][] {
  const k = krizenia(pramene.map((p) => krivka(p.body)))
  return pramene.map((p, i) =>
    k
      .flatMap((x, n) => [x.a, x.b].filter((m) => m[0] === i).map((m) => ({ kedy: m[1], krizenie: n })))
      .sort((a, b) => a.kedy - b.kedy)
      .map((u, n) => ({ ...u, nad: p.kod[n] === 'n' })),
  )
}
const cesta = (b: readonly Bod[]): string => 'M' + b.map((x) => `${x[0].toFixed(1)} ${x[1].toFixed(1)}`).join('L')

/** Kresba: celé laná a nad nimi znova každý prameň, ktorý ide navrchu, s tieňom pod sebou. */
export function lana(pramene: readonly Pramen[], w = 15): Tvar[] {
  const krivky = pramene.map((p) => krivka(p.body))
  const konce = pramene.map((p, i) => Math.round((p.po ?? p.body.length - 1) * NA_USEK))
  const ud = udalosti(pramene)
  const von: Tvar[] = []
  const zakonci = (b: readonly Bod[], f: string): Tvar[] => {
    const [x, y] = [b.at(-1)!, b.at(-4) ?? b[0]!]
    return [{ d: `M${y[0]} ${y[1]}L${x[0]} ${x[1]}`, s: tmavsia(f, 0.55), w: w * 0.98 }, { d: `M${y[0]} ${y[1]}L${x[0]} ${x[1]}`, s: svetlejsia(f, 0.75), w: w * 0.72 }]
  }
  krivky.forEach((k, i) => von.push(...rurka(cesta(k.slice(0, konce[i]! + 1)), w, pramene[i]!.farba), ...zakonci(k.slice(0, konce[i]! + 1), pramene[i]!.farba)))
  const dlzka = (k: readonly Bod[], od: number, smer: 1 | -1, kolko: number): number => {
    let [i, d] = [od, 0]
    while (k[i + smer] && d < kolko) {
      d += Math.hypot(k[i + smer]![0] - k[i]![0], k[i + smer]![1] - k[i]![1])
      i += smer
    }
    return i
  }
  // Druhý prameň kríženia ešte nemusí byť uviazaný; potom niet nad čím ísť.
  const uviazane = (n: number, i: number, kedy: number): boolean => ud.every((u, j) => u.every((x) => x.krizenie !== n || (j === i && x.kedy === kedy) || x.kedy <= konce[j]!))
  ud.forEach((u, i) => {
    for (const x of u) {
      if (!x.nad || x.kedy > konce[i]! || !uviazane(x.krizenie, i, x.kedy)) continue
      const k = krivky[i]!
      const kus = (o: number) => cesta(k.slice(dlzka(k, x.kedy, -1, w * o), Math.min(konce[i]!, dlzka(k, x.kedy, 1, w * (o + 0.1))) + 1))
      const [spod, farba, lesk] = rurka(kus(1.05), w, pramene[i]!.farba)
      von.push({ d: kus(0.48), s: '#1d1630', w: w + 3.5, o: 0.26, ostre: true }, { ...spod!, d: kus(0.72), ostre: true }, { ...farba!, ostre: true }, { ...lesk!, ostre: true })
    }
  })
  return von
}
/** Ten istý uzol stiahnutý: body bližšie k stredu, konce ostanú. */
export const stiahni = (b: readonly Bod[], stred: Bod, k: number, konce = 1): Bod[] => b.map((x, i) => (i < konce || i >= b.length - konce ? x : [stred[0] + (x[0] - stred[0]) * k, stred[1] + (x[1] - stred[1]) * k]))

// ───────────── uzly ─────────────

export const CERVENE = '#e0574a'
export const MODRE = '#3f86cf'
const LANO = '#e2b063'

export const OSMICKA: Pramen = { farba: LANO, kod: 'npnpnpnp', body: [[-500, 130], [-10, 130], [70, 130], [128, 128], [200, 122], [232, 86], [196, 52], [152, 72], [126, 130], [100, 170], [68, 152], [64, 112], [92, 86], [150, 92], [222, 104], [300, 108]] }
export const OSMICKA_TUHA: Pramen = { ...OSMICKA, body: [[-500, 118], [-10, 118], [60, 117], [118, 116], [172, 116], [205, 104], [203, 78], [172, 78], [146, 100], [128, 130], [104, 146], [84, 132], [88, 104], [112, 88], [150, 90], [196, 92], [240, 101], [286, 104]] }

/** Ambulančný uzol: dva polovičné uzly, druhý opačne než prvý. `po` ukáže, koľko je už uviazané. */
const zrkadli = (b: readonly Bod[]): Bod[] => b.map((x) => [320 - x[0], x[1]])
const PRVY: readonly Bod[] = [[-400, 250], [-10, 214], [66, 200], [120, 184], [148, 156], [172, 184], [200, 156]]
export const ambulancny = (po?: number): Pramen[] => {
  const body: Bod[] = [...PRVY, [240, 136], [244, 108], [200, 86], [172, 58], [148, 86], [120, 58], [62, 24]]
  const kde = po === undefined ? {} : { po }
  return [{ farba: CERVENE, kod: 'npnnpn', body, ...kde }, { farba: MODRE, kod: 'pnppnp', body: zrkadli(body), ...kde }]
}
export const POLOVICA: readonly Pramen[] = [{ farba: CERVENE, kod: 'npn', body: [...PRVY, [246, 110], [262, 40]] }, { farba: MODRE, kod: 'pnp', body: zrkadli([...PRVY, [246, 110], [262, 40]]) }]
/** Stiahnutý: dve slučky, ktoré sa držia navzájom; oba konce každého lana sú na tej istej strane. */
const SLUCKA: readonly Bod[] = [[-400, 96], [-10, 96], [70, 98], [122, 98], [160, 88], [196, 80], [222, 112], [196, 144], [160, 136], [122, 126], [84, 132], [52, 158]]
export const AMBULANCNY_TUHY: readonly Pramen[] = [{ farba: CERVENE, kod: 'pnppnp', body: SLUCKA }, { farba: MODRE, kod: 'npnnpn', body: zrkadli(SLUCKA) }]

/** Dračia slučka: očko, koniec zospodu hore, poza hlavné lano a späť dolu tým istým očkom. */
export const draciaSlucka = (po?: number): Pramen => ({
  farba: LANO, ...(po === undefined ? {} : { po }), kod: 'nppnnpnppnpnnp',
  body: [[160, -300], [160, -12], [160, 30], [161, 74], [146, 94], [114, 104], [116, 134], [160, 146], [204, 134], [208, 104], [178, 84], [138, 76], [88, 78], [44, 106], [34, 160], [84, 206], [158, 214], [214, 198], [204, 172], [186, 142], [182, 104], [180, 54], [160, 24], [140, 54], [138, 104], [137, 142], [130, 184]],
})

// ───────────── lodný uzol na tyči ─────────────

const TYC_HORE = 84
const TYC_DOLE = 138
const tyc: readonly Tvar[] = [{ d: 'M-500 84H820V138H-500Z', f: '#b47a45', s: '#7f4f28', w: 2 }, { d: 'M-500 93H820', s: '#dcae7a', w: 7, o: 0.8 }, { d: 'M-500 130H820', s: '#8a5730', w: 9, o: 0.5 }]
const nadTycou = (b: readonly Bod[], tien = b, f = LANO): Tvar[] => [{ d: cesta(krivka(tien)), s: '#1d1630', w: 20, o: 0.3, ostre: true }, ...rurka(cesta(krivka(b)), 15, f)]
const volne = (b: readonly Bod[], koniec = false): Tvar[] => (koniec ? lana([{ farba: LANO, kod: '', body: b }]) : rurka(cesta(krivka(b)), 15, LANO))
/** `krok` 1 až 4: prvý závit, kríž, koniec pod krížom, stiahnuté. */
export function lodny(krok: 1 | 2 | 3 | 4): Tvar[] {
  const s = krok === 4 ? 13 : 30
  const [a, b] = [160 + s, 160 - s]
  // Zadné oblúky sú za tyčou, vidno z nich len to, čo presahuje.
  const vzadu = [...volne([[a, TYC_HORE + 6], [a + 4, TYC_HORE - 12], [a + 16, TYC_HORE - 10], [a + 22, TYC_HORE + 20], [a + 26, TYC_DOLE + 4], [a + 24, TYC_DOLE + 14], [a + 14, TYC_DOLE - 2]]), ...(krok > 2 ? volne([[b - 22, TYC_HORE + 4], [b - 24, TYC_HORE - 12], [b - 8, TYC_HORE - 10], [b - 8, TYC_HORE + 30], [b - 8, TYC_DOLE + 12], [b, TYC_DOLE + 12], [b, TYC_DOLE - 4]]) : [])]
  const hlavne = nadTycou([[a, 560], [a, TYC_DOLE + 20], [a, TYC_DOLE - 20], [a, TYC_HORE - 4]], [[a, TYC_DOLE], [a, TYC_HORE]])
  const koniecHore = nadTycou([[b, TYC_DOLE + 2], [b, TYC_DOLE - 20], [b, TYC_HORE - 2], [b + 2, TYC_HORE - 30]], [[b, TYC_DOLE], [b, TYC_HORE]])
  const spicka = lana([{ farba: LANO, kod: '', body: [[b, TYC_HORE], [b + 1, TYC_HORE - 20], [b + 5, 30], [b + 12, 12]] }])
  const kriz = nadTycou([[a + 16, TYC_DOLE], [a + 4, TYC_DOLE - 14], [b - 6, TYC_HORE + 12], [b - 22, TYC_HORE - 1]])
  return [
    ...(krok === 1 ? volne([[a, TYC_HORE], [a + 4, TYC_HORE - 12], [a + 16, TYC_HORE - 10], [a + 20, TYC_HORE + 20]]) : vzadu),
    ...(krok === 2 ? lana([{ farba: LANO, kod: '', body: [[b - 20, TYC_HORE + 4], [b - 34, TYC_HORE - 22], [b - 70, TYC_HORE - 44]] }]) : []),
    ...tyc, ...hlavne,
    ...(krok === 1 ? lana([{ farba: LANO, kod: '', body: [[a + 24, TYC_DOLE], [a + 26, TYC_DOLE + 16], [a + 50, 190], [a + 86, 204]] }]).map((t) => t) : []),
    ...(krok > 2 ? [...koniecHore, ...spicka] : []),
    ...(krok > 1 ? kriz : []),
  ]
}
