// SPDX-License-Identifier: MPL-2.0
// Kresby rád ako obyčajné údaje: zoznam ciest, ktoré vykreslí Tvary.svelte. Plátno má vždy 320 × 220 bodov, svetlo ide zľava
// hore. Postava je skladačka z hrubých zaoblených čiar, preto sa dá každá poloha napísať ako pár bodov a skontrolovať skúškou.

export interface Tvar {
  readonly d?: string
  /** Výplň; bez nej je len čiara. */
  readonly f?: string
  readonly s?: string
  readonly w?: number
  readonly o?: number
  /** Čiarkovanie. */
  readonly c?: string
  /** Ostrý roh a koniec namiesto oblého. */
  readonly ostre?: true
  /** Posun, otočenie a mierka (atribút transform). */
  readonly m?: string
  /** Text v kresbe: len čísla a značky, ktoré sa neprekladajú, alebo vzor z obsahu v reči používateľa. */
  readonly t?: string
  /** Text sa začína v bode `x`; inak je okolo neho vystredený. */
  readonly zlava?: true
  readonly x?: number
  readonly y?: number
  readonly v?: number
  /** Zvuk, para alebo voda sa jemne rozsvecujú. */
  readonly hybe?: 'blika'
  /** Kam sa šípka pohupuje. */
  readonly smer?: Bod
}
export type Bod = readonly [number, number]

export const SIRKA = 320
export const VYSKA = 220

// ───────────── farby ─────────────

const cisla = (f: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16)) as [number, number, number]
/** Zmiešanie dvoch farieb `#rrggbb`; `k` je podiel druhej. */
export const zmes = (a: string, b: string, k: number): string => {
  const [x, y] = [cisla(a), cisla(b)]
  return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * k).toString(16).padStart(2, '0')).join('')
}
export const tmavsia = (f: string, k = 0.28): string => zmes(f, '#1d1b3a', k)
export const svetlejsia = (f: string, k = 0.4): string => zmes(f, '#fffbe9', k)

export const F = {
  kozaA: '#f2bd97', kozaB: '#c98a5e', vlasyA: '#6b4329', vlasyB: '#2f2530', triA: '#3f8fd6', nohA: '#3d4f7c', triB: '#f28b3b', nohB: '#3f7a63',
  topanka: '#40364e', cervena: '#df3b45', zelena: '#35a268', zlta: '#ffc93d', modra: '#3f8fd6', biela: '#ffffff', papier: '#fff8ea', tmava: '#3a3350', drevo: '#c98d55', kov: '#b9c6d6', voda: '#6cc3f2', siva: '#8c93a8',
} as const

// ───────────── čiary ─────────────

const z = (n: number): number => Math.round(n * 10) / 10
/** Lomená čiara so zaoblenými kĺbmi. */
export function hladka(b: readonly Bod[], r = 7): string {
  let d = `M${z(b[0]![0])} ${z(b[0]![1])}`
  for (let i = 1; i < b.length - 1; i++) {
    const [p, k, n] = [b[i - 1]!, b[i]!, b[i + 1]!]
    const bod = (c: Bod): Bod => {
      const l = Math.hypot(c[0] - k[0], c[1] - k[1]) || 1
      const q = Math.min(r, l / 2) / l
      return [z(k[0] + (c[0] - k[0]) * q), z(k[1] + (c[1] - k[1]) * q)]
    }
    const [a, e] = [bod(p), bod(n)]
    d += `L${a[0]} ${a[1]}Q${z(k[0])} ${z(k[1])} ${e[0]} ${e[1]}`
  }
  const o = b.at(-1)!
  return `${d}L${z(o[0])} ${z(o[1])}`
}
/** Kruh alebo elipsa ako cesta. */
export const kruh = (x: number, y: number, r: number, ry = r): string => `M${z(x - r)} ${z(y)}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`
export const obdlz = (x: number, y: number, w: number, h: number, r = 0): string => (r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`)

/** Hrubá oblá čiara s tieňom vpravo dole a svetlom vľavo hore: ruka, noha, trup, lano. */
export function rurka(d: string, w: number, f: string): Tvar[] {
  return [
    { d, s: tmavsia(f, 0.34), w },
    { d, s: f, w: w * 0.84, m: `translate(${z(-w * 0.05)} ${z(-w * 0.07)})` },
    { d, s: svetlejsia(f, 0.55), w: w * 0.2, o: 0.55, m: `translate(${z(-w * 0.17)} ${z(-w * 0.21)})` },
  ]
}
/** Plná plocha s tmavším okrajom a svetlou hranou. */
export const plocha = (d: string, f: string, m?: string): Tvar[] => [{ d, f, s: tmavsia(f, 0.32), w: 1.6, ...(m ? { m } : {}) }]

/** Šípka pohybu: biely okraj, aby bola vidno na všetkom. */
export function sipka(b: readonly Bod[], f: string = F.cervena, w = 5.5, r = 26): Tvar[] {
  const [a, k] = [b.at(-2)!, b.at(-1)!]
  const u = Math.atan2(k[1] - a[1], k[0] - a[0])
  const v = w * 2.5
  const rameno = (o: number): Bod => [k[0] - Math.cos(u + o) * v, k[1] - Math.sin(u + o) * v]
  const hrot = `${hladka([rameno(0.62), k, rameno(-0.62)], 1)}Z`
  const koniec: Bod = [k[0] - Math.cos(u) * w * 1.6, k[1] - Math.sin(u) * w * 1.6]
  const d = hladka([...b.slice(0, -1), koniec], r)
  const smer: Bod = [z(Math.cos(u) * 4), z(Math.sin(u) * 4)]
  return [
    { d, s: F.biela, w: w + 4.5, smer }, { d: hrot, f: F.biela, s: F.biela, w: 6, smer },
    { d, s: f, w, smer }, { d: hrot, f, s: f, w: 2, smer },
  ]
}

// ───────────── postavy ─────────────

export interface Hlava {
  readonly x: number
  readonly y: number
  readonly r?: number
  /** Kam sa pozerá: profil doprava alebo doľava, zo zadu, zhora (vidno vlasy), spredu. */
  readonly pohlad?: 'vpravo' | 'vlavo' | 'spredu' | 'zozadu'
  readonly uhol?: number
  readonly koza?: string
  readonly vlasy?: string
  readonly oci?: 'zavrete' | 'otvorene'
  readonly usta?: 'usmev' | 'otvorene' | 'smutne' | 'rovne' | 'krive'
}
/** Hlava; kreslí sa v jednotkách polomeru a potom sa posunie a otočí. */
export function hlava(h: Hlava): Tvar[] {
  const r = h.r ?? 15
  const [koza, vlasy] = [h.koza ?? F.kozaA, h.vlasy ?? F.vlasyA]
  const pohlad = h.pohlad ?? 'vpravo'
  const m = `translate(${z(h.x)} ${z(h.y)}) rotate(${h.uhol ?? 0}) scale(${pohlad === 'vlavo' ? -r / 20 : r / 20} ${r / 20})`
  const ciara = tmavsia(koza, 0.55)
  const t = (x: Tvar): Tvar => ({ ...x, m })
  if (pohlad === 'zozadu') return [t({ d: kruh(0, 0, 20), f: vlasy, s: tmavsia(vlasy), w: 1.6 }), t({ d: 'M-13-8C-8-15 2-17 9-13', s: svetlejsia(vlasy, 0.3), w: 4, o: 0.6 })]
  if (pohlad === 'spredu') {
    const usta = { usmev: 'M-6 9Q0 14 6 9', otvorene: kruh(0, 10.5, 3.6, 4.4), smutne: 'M-5.500 11.500Q0 7 5.500 11.500', rovne: 'M-5 10.500H5', krive: 'M-6.500 9Q-1 11 2 10.500T7.500 14.500' }[h.usta ?? 'usmev']
    return [
      t({ d: kruh(-19, 1, 4) + kruh(19, 1, 4), f: koza, s: tmavsia(koza, 0.3), w: 1.4 }),
      t({ d: kruh(0, 0, 19.5, 20.500), f: koza, s: tmavsia(koza, 0.3), w: 1.6 }),
      t({ d: kruh(-6, -4, 9, 8), f: svetlejsia(koza, 0.5), o: 0.35 }),
      t({ d: 'M-20-1C-23-17-12-25 1-24.500 14-24 22-16 20-1 18-7 15-10 11-11 2-8-9-9-13-12-17-9-19-6-20-1Z', f: vlasy, s: tmavsia(vlasy), w: 1.4 }),
      ...(h.oci === 'zavrete' ? [t({ d: 'M-10 1Q-7 4-4 1M4 1Q7 4 10 1', s: ciara, w: 1.9 })] : [t({ d: kruh(-7, 0, 2) + kruh(7, 0, 2), f: '#2b2440' })]),
      t({ d: 'M0 2.500Q2.300 5.500-.8 6', s: ciara, w: 1.5, o: 0.7 }),
      t(h.usta === 'otvorene' ? { d: usta, f: '#8a2f3c' } : { d: usta, s: '#a8434a', w: 2.2 }),
    ]
  }
  const usta = { usmev: 'M19 8Q15 11.500 11 9', otvorene: 'M19.300 5.500 12 8 18 12.500Z', smutne: 'M18.500 10Q15 7.500 12 9.500', rovne: 'M19 8.500 12.500 8.500', krive: 'M19 8.500 12.500 10' }[h.usta ?? 'rovne']
  return [
    t({ d: 'M-4-20C10-21 18-14 19-5 19.500-2.500 24.500 1.500 24 3.200 23.700 4.300 20.500 4 20 5 19.500 6.500 20.300 8 19.600 9.500 19 11 19.500 15 15 17.500 9 20 3 20-3 19.500-14 18-20 9-20-1-20-12-13-19.500-4-20Z', f: koza, s: tmavsia(koza, 0.3), w: 1.6 }),
    t({ d: kruh(7, -6, 7, 6), f: svetlejsia(koza, 0.5), o: 0.35 }),
    t({ d: 'M18-9C13-10 8-9 4-5 3-1 1 1-1 1-5-4-9 2-6 7-7 13-10 16-13 17-20 12-24 3-22-7-19-20-4-26 8-22 15-20 19-15 18-9Z', f: vlasy, s: tmavsia(vlasy), w: 1.4 }),
    t({ d: kruh(-2, 4, 3.6, 4.6), f: koza, s: tmavsia(koza, 0.3), w: 1.3 }),
    t(h.oci === 'zavrete' ? { d: 'M10 .5Q13 3 16 .8', s: ciara, w: 1.9 } : { d: kruh(13.500, -0.5, 1.9, 2.3), f: '#2b2440' }),
    t(h.usta === 'otvorene' ? { d: usta, f: '#8a2f3c' } : { d: usta, s: '#a8434a', w: 2 }),
  ]
}

export const ruka = (b: readonly Bod[], rukav: string, koza: string, w = 12, r = 6): Tvar[] => {
  const k = b.at(-1)!
  const l = b.at(-2)!
  const dlzka = Math.hypot(k[0] - l[0], k[1] - l[1]) || 1
  // Rukáv siaha za lakeť, zvyšok je predlaktie a dlaň.
  const po: Bod = [l[0] + (k[0] - l[0]) * 0.28, l[1] + (k[1] - l[1]) * 0.28]
  return [...rurka(hladka([po, [k[0] - (k[0] - l[0]) / dlzka, k[1] - (k[1] - l[1]) / dlzka]], r), w * 0.74, koza), ...plocha(kruh(k[0], k[1], w * 0.5), koza), ...rurka(hladka([...b.slice(0, -1), po], r), w, rukav)]
}
export const noha = (b: readonly Bod[], nohavica: string, w = 15, topanka: string | undefined = F.topanka, smer = 0): Tvar[] => {
  const k = b.at(-1)!
  return [...(topanka ? plocha('M-6-5C0-6 6-3 12-1 15 0 15 5 12 5H-6C-9 5-9-5-6-5Z', topanka, `translate(${z(k[0])} ${z(k[1])}) rotate(${smer})`) : []), ...rurka(hladka(b, 9), w, nohavica)]
}
export const trup = (b: readonly Bod[], f: string, w = 27): Tvar[] => rurka(hladka(b, 12), w, f)

// ───────────── spoločné veci ─────────────

export const podlaha = (y = 186, sirka = 128): Tvar[] => [{ d: kruh(160, y, sirka, 15), f: '#38305a', o: 0.13 }]
/** Obláčik s otáznikom alebo výkričníkom. */
export const bublina = (x: number, y: number, t: string, f: string = F.biela, chvost: -1 | 1 = 1, w = 21): Tvar[] => [
  { d: `M${x - 6} ${y + 9}L${x + 15 * chvost} ${y + 26}L${x + 8} ${y + 9}Z`, f, s: tmavsia(f, 0.25), w: 1.6 },
  { d: kruh(x, y, w, 15), f, s: tmavsia(f, 0.25), w: 1.6 },
  { d: kruh(x, y, w - 1.6, 13.4), f },
  { t, x, y: y + 7.500, v: t.length > 2 ? 17 : 22, f: F.tmava },
]
/** Krúžok s číslom kroku alebo počtom. */
export const pocet = (x: number, y: number, t: string, f: string = F.cervena, r = 17): Tvar[] => [
  { d: kruh(x + 1, y + 2, r + 1), f: '#2a2145', o: 0.22 }, { d: kruh(x, y, r), f, s: F.biela, w: 3 }, { t, x, y: y + r * 0.37, v: t.length > 2 ? r * 0.92 : r * 1.12, f: F.biela },
]
export const zakaz = (x: number, y: number, r: number): Tvar[] => [
  { d: kruh(x, y, r) + `M${z(x - r * 0.7)} ${z(y - r * 0.7)}L${z(x + r * 0.7)} ${z(y + r * 0.7)}`, s: F.biela, w: 10 }, { d: kruh(x, y, r) + `M${z(x - r * 0.7)} ${z(y - r * 0.7)}L${z(x + r * 0.7)} ${z(y + r * 0.7)}`, s: F.cervena, w: 6 },
]
export const fajka = (x: number, y: number, r = 15): Tvar[] => [{ d: kruh(x, y, r), f: F.zelena, s: F.biela, w: 3 }, { d: `M${x - r * 0.45} ${y}l${r * 0.33} ${r * 0.36} ${r * 0.6}${-r * 0.7}`, s: F.biela, w: r * 0.25 }]
/** Telefón; `t` je číslo, ktoré sa práve volá. */
export const telefon = (x: number, y: number, k: number, t: string, m = ''): Tvar[] => {
  const a = `translate(${x} ${y}) scale(${k}) ${m}`
  return [
    { d: obdlz(-24, -42, 50, 88, 9), f: '#211d36', o: 0.25, m: a }, { d: obdlz(-25, -45, 50, 88, 9), f: '#3a3350', s: '#211d36', w: 1.6, m: a }, { d: obdlz(-20.500, -38, 41, 74, 5), f: '#e9f5ff', m: a },
    { d: kruh(0, 20, 9.500), f: F.zelena, m: a }, { d: 'M-4.500 17c0 4 3.500 7.500 7.500 7.500l1.500-2-2.500-1.800-1.300.8c-1.300-.7-2-1.500-2.600-2.700l.9-1.300L-2.700 15Z', f: F.biela, m: a },
    { t, x: 0, y: -8, v: 19, f: F.tmava, m: a },
  ]
}
/** Zvukové vlny hlasitého odposluchu. */
export const vlny = (x: number, y: number, smer: 1 | -1 = 1, f: string = F.modra): Tvar[] => [0, 1, 2].map((i) => ({ d: `M${x + smer * i * 9} ${y - 7 - i * 5}Q${x + smer * (8 + i * 11)} ${y} ${x + smer * i * 9} ${y + 7 + i * 5}`, s: f, w: 4, o: 1 - i * 0.24, hybe: 'blika' as const }))
