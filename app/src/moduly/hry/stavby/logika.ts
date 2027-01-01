// SPDX-License-Identifier: MPL-2.0
// Staviteľ: podložka 10 × 10 stĺpcov, v každom stĺpci diely odspodu. Čisté funkcie: čo kam dosadne, ktoré políčko je pod
// prstom pri každom otočení, poradie kreslenia, história a zápis do zariadenia. Kreslí sa v kresli.ts.

export const N = 10
export const VYSKA = 10

export const SADY = ['hrad', 'mesto'] as const
export type Sada = (typeof SADY)[number]

interface Popis {
  /** Písmeno v uloženej stavbe; po vydaní sa nemení. */
  readonly kod: string
  /** O koľko zdvihne to, čo príde naň. */
  readonly v: number
  /** Patrí len na zem, pod všetko ostatné. */
  readonly zem?: true
  /** Uzavrie stĺpec: ďalší diel sa vsunie pod neho, napr. strecha sa zdvihne. */
  readonly vrch?: true
}
export const DIELY = {
  mur: { kod: 'm', v: 1 },
  okno: { kod: 'o', v: 1 },
  brana: { kod: 'b', v: 1 },
  vezaO: { kod: 'v', v: 1 },
  vezaH: { kod: 'h', v: 1 },
  cimburie: { kod: 'c', v: 0.25 },
  strecha: { kod: 's', v: 2, vrch: true },
  most: { kod: 'w', v: 1, vrch: true },
  priekopa: { kod: 'p', v: 0, zem: true },
  strom: { kod: 't', v: 2, vrch: true },
  pochoden: { kod: 'f', v: 1, vrch: true },
  sklo: { kod: 'g', v: 1 },
  biela: { kod: 'i', v: 1 },
  tehla: { kod: 'e', v: 1 },
  obchod: { kod: 'x', v: 1 },
  zelen: { kod: 'z', v: 0.25 },
  terasa: { kod: 'a', v: 1, vrch: true },
  panely: { kod: 'l', v: 1, vrch: true },
  cesta: { kod: 'r', v: 0, zem: true },
  lampa: { kod: 'k', v: 2, vrch: true },
} as const satisfies Record<string, Popis>
export type Diel = keyof typeof DIELY
export const popis = (d: Diel): Popis => DIELY[d]

export const SADA_DIELOV: Readonly<Record<Sada, readonly Diel[]>> = {
  hrad: ['mur', 'okno', 'brana', 'vezaO', 'vezaH', 'cimburie', 'strecha', 'pochoden', 'priekopa', 'most', 'strom'],
  mesto: ['sklo', 'biela', 'tehla', 'obchod', 'zelen', 'terasa', 'panely', 'cesta', 'lampa', 'strom'],
}

export type Stlpec = readonly Diel[]
/** Sto stĺpcov, index y * N + x. */
export type Stavba = readonly Stlpec[]
export const PRAZDNA: Stavba = Array.from({ length: N * N }, () => [])
export const index = (x: number, y: number) => y * N + x
export const vnutri = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N

/** Výška stĺpca po dielmi; `po` = koľko dielov odspodu sa ráta. */
export function vyska(s: Stlpec, po = s.length): number {
  let v = 0
  for (let i = 0; i < po; i++) v += popis(s[i]!).v
  return v
}

/** Stĺpec po položení dielu, alebo `undefined`, keď sa tam nezmestí. `kde` je poradie nového dielu. */
export function poloz(s: Stlpec, d: Diel): { readonly stlpec: Stlpec; readonly kde: number } | undefined {
  const p = popis(d)
  let novy: Diel[]
  let kde: number
  if (p.zem) {
    if (s[0] === d) return undefined
    novy = s[0] && popis(s[0]).zem ? [d, ...s.slice(1)] : [d, ...s]
    kde = 0
  } else {
    const navrchu = s.at(-1)
    const uzavrety = navrchu !== undefined && popis(navrchu).vrch === true
    if (uzavrety && p.vrch) {
      if (navrchu === d) return undefined
      novy = [...s.slice(0, -1), d]
      kde = novy.length - 1
    } else if (uzavrety) {
      // Most a strom na zemi sa nezdvihnú, diel ich nahradí; strecha, pochodeň a lampa vystúpia vyššie.
      const zmizne = navrchu === 'most' || navrchu === 'strom'
      novy = zmizne ? [...s.slice(0, -1), d] : [...s.slice(0, -1), d, navrchu]
      kde = zmizne ? novy.length - 1 : novy.length - 2
    } else {
      // Dve tenké podlahy na sebe nemajú zmysel.
      if (navrchu === d && p.v < 1) return undefined
      novy = [...s, d]
      kde = novy.length - 1
    }
  }
  return vyska(novy) > VYSKA ? undefined : { stlpec: novy, kde }
}

export const zmen = (st: Stavba, i: number, s: Stlpec): Stavba => st.map((x, j) => (j === i ? s : x))

// ─────────── pohľad ───────────

/** Otočenie pohľadu po 90°. */
export type Otocenie = 0 | 1 | 2 | 3

/** Políčko stavby → políčko, ako ho vidno: (a, b) rastie k človeku, a doprava, b doľava. */
export function doPohladu(x: number, y: number, r: Otocenie): readonly [number, number] {
  const m = N - 1
  return r === 0 ? [x, y] : r === 1 ? [y, m - x] : r === 2 ? [m - x, m - y] : [m - y, x]
}
export const zPohladu = (a: number, b: number, r: Otocenie) => doPohladu(a, b, ((4 - r) % 4) as Otocenie)

/** Poradie kreslenia odzadu dopredu. Stĺpec sa kreslí celý, preto stačí vzdialenosť od človeka. */
export const PORADIE: readonly (readonly [number, number])[] = Array.from({ length: N * N }, (_, i) => [i % N, Math.floor(i / N)] as const).sort(
  (p, q) => p[0] + p[1] - (q[0] + q[1]) || p[0] - q[0],
)

/** Podlažie je vysoké polovicu šírky políčka. */
export const PODLAZIE = 0.5
/** Bod v pohľade → obrazovka; jednotka je šírka políčka, [0, 0] je zadný roh podložky. */
export const premietni = (a: number, b: number, z: number): readonly [number, number] => [(a - b) / 2, (a + b) / 4 - z * PODLAZIE]

/** Políčko (v pohľade) pod bodom obrazovky. Čo je vpredu, má prednosť; stĺpec sa dá chytiť za strechu aj za stenu. */
export function podPrstom(px: number, py: number, vyskaV: (a: number, b: number) => number): readonly [number, number] | undefined {
  for (let i = PORADIE.length - 1; i >= 0; i--) {
    const [a, b] = PORADIE[i]!
    const [sx, sy] = premietni(a, b, 0)
    const dx = Math.abs(px - sx)
    if (dx > 0.5) continue
    const h = vyskaV(a, b) * PODLAZIE
    // Horná a dolná hrana šesťuholníka, ktorý stĺpec na obrazovke zaberá.
    if (py >= sy - h + dx / 2 && py <= sy + 0.5 - dx / 2) return [a, b]
  }
  return undefined
}

// ─────────── história ───────────

export interface Historia {
  readonly teraz: Stavba
  readonly spat: readonly Stavba[]
  readonly znova: readonly Stavba[]
}
const NAJVIAC = 80
export const zacni = (teraz: Stavba): Historia => ({ teraz, spat: [], znova: [] })
export const pridaj = (h: Historia, teraz: Stavba): Historia => (teraz === h.teraz ? h : { teraz, spat: [...h.spat, h.teraz].slice(-NAJVIAC), znova: [] })
export const krokSpat = (h: Historia): Historia => (h.spat.length === 0 ? h : { teraz: h.spat.at(-1)!, spat: h.spat.slice(0, -1), znova: [h.teraz, ...h.znova] })
export const krokZnova = (h: Historia): Historia => (h.znova.length === 0 ? h : { teraz: h.znova[0]!, spat: [...h.spat, h.teraz], znova: h.znova.slice(1) })

// ─────────── zápis ───────────

const PODLA_KODU = new Map<string, Diel>((Object.keys(DIELY) as Diel[]).map((d) => [DIELY[d].kod, d]))

/** Sto stĺpcov oddelených čiarkou, každý diel jedno písmeno. */
export const zapis = (st: Stavba): string => st.map((s) => s.map((d) => DIELY[d].kod).join('')).join(',')

/** Prečíta zápis. Čo nepozná, nepatrí do sady alebo sa nezmestí, vynechá; celkom iný tvar je prázdna podložka. */
export function precitaj(x: unknown, sada: Sada): Stavba {
  if (typeof x !== 'string' || x.length > N * N * (VYSKA * 4 + 1)) return PRAZDNA
  const stlpce = x.split(',')
  if (stlpce.length !== N * N) return PRAZDNA
  return stlpce.map((s) => {
    let stlpec: Stlpec = []
    for (const z of s) {
      const d = PODLA_KODU.get(z)
      if (d && SADA_DIELOV[sada].includes(d)) stlpec = poloz(stlpec, d)?.stlpec ?? stlpec
    }
    return stlpec
  })
}

/** Predloha z mapy: riadok = desať políčok oddelených medzerou, `.` je prázdne. */
export const zMapy = (sada: Sada, riadky: readonly string[]): Stavba => precitaj(riadky.map((r) => r.trim().split(/\s+/).map((s) => s.replaceAll('.', '')).join(',')).join(','), sada)

/** Stále rovnaké „náhodné“ číslo 0 až 1 pre miesto: ktoré okno svieti, kde rastie tráva. */
export function zrno(...n: readonly number[]): number {
  let h = 2166136261
  for (const c of n) h = Math.imul(h ^ (Math.round(c * 8) + 97), 16777619) ^ (h >>> 13)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

// ─────────── tieň ───────────

export type Bod3 = readonly [number, number, number]

/** Konvexný obal bodov v rovine (Andrew). */
export function obal(body: readonly (readonly [number, number])[]): readonly (readonly [number, number])[] {
  const b = [...body].sort((p, q) => p[0] - q[0] || p[1] - q[1])
  const kriz = (o: readonly [number, number], p: readonly [number, number], q: readonly [number, number]) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])
  const pol = (z: readonly (readonly [number, number])[]) => {
    const r: (readonly [number, number])[] = []
    for (const p of z) {
      while (r.length >= 2 && kriz(r.at(-2)!, r.at(-1)!, p) <= 0) r.pop()
      r.push(p)
    }
    r.pop()
    return r
  }
  return [...pol(b), ...pol(b.reverse())]
}

/** Tieň stĺpca (a, b) vysokého `h` na vodorovnej ploche vo výške `z`; svetlo ide smerom (sa, sb) na jedno podlažie. */
export function tienNaZem(a: number, b: number, h: number, z: number, sa: number, sb: number): readonly (readonly [number, number])[] {
  const d = Math.max(0, h - z)
  const rohy = [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]] as const
  return obal([...rohy, ...rohy.map(([x, y]) => [x + sa * d, y + sb * d] as const)])
}
