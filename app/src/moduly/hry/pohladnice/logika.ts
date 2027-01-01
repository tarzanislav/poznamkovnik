// SPDX-License-Identifier: MPL-2.0
// Pohľadnica ako údaje: papier a veci na ňom v poradí, v akom ležia. Kratšia strana má vždy 1000 jednotiek, dlhšia 1400.
// Id (príležitosti, farby, vzory, rámy, štítky, nálepky, kvety) sú uložené v zariadení, po vydaní sa nemenia.

import { MENA_KVETOV, MENA_VETVICIEK } from './kvety'
import { MENA_NALEPIEK, type IdNalepky, NALEPKY, type Druh } from './nalepky'
import { HUSTOTY, type Hustota, LADENIA, type Ladenie, type Rastlina } from './skladba'
import { kontrast, ton } from './stetec'

export const KRATSIA = 1000
export const DLHSIA = 1400
export const NAJVIAC_VECI = 60
export const NAJVIAC_KARIET = 12
export const NAJVIAC_VLASTNYCH = 24
export const NAJVIAC_ZNAKOV = 240

export const PRILEZITOSTI = ['narodeniny', 'meniny', 'dakujem', 'mysl', 'uzdravenie', 'mama', 'otec', 'jar', 'velkanoc', 'vianoce', 'novyrok', 'prazdna'] as const
export type Prilezitost = (typeof PRILEZITOSTI)[number]

/** Papier, trhaný papier aj štítky majú tie isté farby. */
export const PAPIERE = {
  biela: '#fffefb',
  kremova: '#fbf3e4',
  ruzova: '#f8d5da',
  broskynova: '#fbd9c2',
  maslova: '#fbeab2',
  matova: '#cfe6d6',
  belasa: '#cde2f0',
  levandulova: '#ddd5f0',
  kraft: '#d3b18a',
  koralova: '#ee8a7d',
  vinova: '#8a2c42',
  lesna: '#2f5f4b',
  polnocna: '#2b3563',
} as const
export type FarbaPapiera = keyof typeof PAPIERE
export const FARBY_PAPIERA = Object.keys(PAPIERE) as readonly FarbaPapiera[]
export const VZORY = ['ziadny', 'bodky', 'pasiky', 'kocky', 'kvietky', 'listky', 'srdiecka', 'hviezdicky', 'vlocky', 'luce'] as const
export type Vzor = (typeof VZORY)[number]
export const RAMY = ['ziadny', 'linka', 'okno', 'vlnky', 'znamka', 'konfety', 'vetvicky'] as const
export type Ramik = (typeof RAMY)[number]
export const TRHANIA = ['ziadny', 'dole', 'hore', 'stred'] as const
export type Trhanie = (typeof TRHANIA)[number]
export interface Papier {
  readonly f: FarbaPapiera
  readonly v: Vzor
  readonly r: Ramik
  /** Pás trhaného papiera, jeho farba a vzor. */
  readonly t: Trhanie
  readonly tf: FarbaPapiera
  readonly tv: Vzor
}

/** Pod textom je vždy jeden z týchto podkladov; „žiadny“ zámerne nie je. */
export const STITKY = ['listok', 'stuha', 'visacka', 'odznak', 'utrzok'] as const
export type Stitok = (typeof STITKY)[number]
/** Farba písma na svetlom a na tmavom podklade. */
export const ATRAMENTY = {
  tmava: ['#3a2f45', '#fffaf0'],
  hneda: ['#6a4028', '#fbe3c4'],
  vinova: ['#94254a', '#ffd5dd'],
  zelena: ['#1f5a40', '#d3f0dc'],
  modra: ['#274b8f', '#d3e6fb'],
  fialova: ['#63399a', '#e8dcfb'],
  zlata: ['#7c520c', '#fbdf9b'],
} as const
export type Atrament = keyof typeof ATRAMENTY
export const MENA_ATRAMENTOV = Object.keys(ATRAMENTY) as readonly Atrament[]
export const REZY = ['silny', 'jemny', 'kurziva'] as const
export type Rez = (typeof REZY)[number]
export const ZAROVNANIA = ['vlavo', 'stred', 'vpravo'] as const
export type Zarovnanie = (typeof ZAROVNANIA)[number]

/** Farba, ktorou sa na daný podklad naozaj píše: z dvojice tá čitateľnejšia, na stredne tmavom papieri sa ešte stmaví. */
export function farbaPisma(a: Atrament, podklad: string): string {
  const [tmava, svetla] = ATRAMENTY[a]
  const jeTmava = kontrast(tmava, podklad) >= kontrast(svetla, podklad)
  let f: string = jeTmava ? tmava : svetla
  for (let i = 0; i < 14 && kontrast(f, podklad) < 4.5; i++) f = ton(f, jeTmava ? -0.03 : 0.03)
  return f
}

/** Farby na prefarbenie nálepiek a stuhy; ukladá sa poradie. */
export const FARBY = ['#e5484d', '#ef7f3c', '#f6c03a', '#8fc24f', '#3f9a63', '#45b5b0', '#62b0e8', '#4a6fd0', '#8d70d8', '#d66bb8', '#f29bb5', '#a06f4e', '#8f95a8', '#fbf6ee'] as const

interface Zaklad {
  readonly x: number
  readonly y: number
  /** Veľkosť: nálepka a väzba sú štvorec s touto stranou, text má túto výšku písma. */
  readonly v: number
  readonly u: number
  readonly zr: boolean
}
export interface VecNalepka extends Zaklad {
  readonly d: 'n'
  readonly i: IdNalepky
  /** Poradie vo FARBY, −1 je vlastná farba nálepky. */
  readonly f: number
}
export interface VecVlastna extends Zaklad {
  readonly d: 'v'
  readonly i: string
}
export interface Pismo {
  readonly t: string
  readonly a: Atrament
  readonly rez: Rez
  /** Prvý odsek je nadpis, ostatné sú menšie. */
  readonly nadpis: boolean
  readonly kam: Zarovnanie
}
export interface VecText extends Zaklad, Pismo {
  readonly d: 't'
  readonly p: Stitok
  readonly pf: FarbaPapiera
}
export interface VecVazba extends Zaklad, Pismo {
  /** Kytica alebo veniec; text má len veniec, v bielom strede. */
  readonly d: 'k' | 'e'
  readonly druhy: readonly Rastlina[]
  readonly hustota: Hustota
  readonly ladenie: Ladenie
  readonly zarodok: number
  /** Farba stuhy; −1 podľa ladenia. */
  readonly stuha: number
}
export type Vec = VecNalepka | VecVlastna | VecText | VecVazba

export interface Karta {
  readonly id: string
  /** Kedy sa naposledy zmenila. */
  readonly cas: number
  readonly pre: Prilezitost
  readonly naSirku: boolean
  readonly p: Papier
  readonly veci: readonly Vec[]
}
export const sirka = (k: Pick<Karta, 'naSirku'>): number => (k.naSirku ? DLHSIA : KRATSIA)
export const vyska = (k: Pick<Karta, 'naSirku'>): number => (k.naSirku ? KRATSIA : DLHSIA)

export const PISMO: Pismo = { t: '', a: 'tmava', rez: 'silny', nadpis: true, kam: 'stred' }
export const PAPIER: Papier = { f: 'kremova', v: 'ziadny', r: 'ziadny', t: 'ziadny', tf: 'biela', tv: 'ziadny' }

/** Najmenšia a najväčšia veľkosť podľa druhu veci. */
export const MEDZE: Readonly<Record<Vec['d'], readonly [number, number]>> = { n: [70, 1300], v: [70, 1300], t: [26, 190], k: [260, 1500], e: [320, 1400] }
export const naMedze = (d: Vec['d'], v: number): number => Math.min(MEDZE[d][1], Math.max(MEDZE[d][0], v))

const zaokruhli = (x: number) => Math.round(x * 10) / 10
/** Posunutie, otočenie, veľkosť; stred veci ostane vždy na papieri. */
export function umiestni<T extends Vec>(v: T, k: Karta, z: { readonly x?: number; readonly y?: number; readonly v?: number; readonly u?: number }): T {
  return {
    ...v,
    x: zaokruhli(Math.min(sirka(k), Math.max(0, z.x ?? v.x))),
    y: zaokruhli(Math.min(vyska(k), Math.max(0, z.y ?? v.y))),
    v: zaokruhli(naMedze(v.d, z.v ?? v.v)),
    u: zaokruhli(((((z.u ?? v.u) % 360) + 540) % 360) - 180),
  }
}
export const zmenVec = (k: Karta, i: number, v: Vec): Karta => ({ ...k, veci: k.veci.map((x, j) => (j === i ? v : x)) })
export const zmaz = (k: Karta, i: number): Karta => ({ ...k, veci: k.veci.filter((_, j) => j !== i) })
/** O jednu vrstvu dopredu (1) alebo dozadu (−1); vráti aj nové poradie vybranej veci. */
export function vrstva(k: Karta, i: number, o: 1 | -1): readonly [Karta, number] {
  const j = i + o
  if (!k.veci[i] || j < 0 || j >= k.veci.length) return [k, i]
  const veci = [...k.veci]
  ;[veci[i], veci[j]] = [veci[j]!, veci[i]!]
  return [{ ...k, veci }, j]
}
/** Papier na výšku alebo na šírku; veci ostanú na tom istom mieste voči okrajom a zmestia sa. */
export function otocPapier(k: Karta): Karta {
  const n = { ...k, naSirku: !k.naSirku }
  const [a, b] = [sirka(n) / sirka(k), vyska(n) / vyska(k)]
  return { ...n, veci: k.veci.map((v) => umiestni(v, n, { x: v.x * a, y: v.y * b, v: v.d === 'e' || v.d === 'k' ? Math.min(v.v, 940) : v.v })) }
}
/** Miesto, ktoré už niečo zaberá: stred, polovičné rozmery a ako veľmi vadí, keď sa zakryje. */
export type Zabrate = readonly [x: number, y: number, w: number, h: number, vaha: number]
/** Kam dať novú vec s polovičnými rozmermi `w` a `h`, aby zakryla čo najmenej; pri zhode bližšie k stredu. */
export function volneMiesto(k: Pick<Karta, 'naSirku'>, w: number, h: number, zabrate: readonly Zabrate[]): readonly [number, number] {
  const [W, H] = [sirka(k), vyska(k)]
  const [ox, oy] = [Math.min(W / 2, w + 30), Math.min(H / 2, h + 30)]
  let naj: readonly [number, number] = [W / 2, H / 2]
  let cena = Infinity
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 10; j++) {
      const [x, y] = [ox + ((W - 2 * ox) * i) / 10, oy + ((H - 2 * oy) * j) / 10]
      let c = Math.hypot(x - W / 2, y - H / 2) / 2500
      for (const [a, b, p, q, vaha] of zabrate) {
        const [dx, dy] = [Math.min(x + w, a + p) - Math.max(x - w, a - p), Math.min(y + h, b + q) - Math.max(y - h, b - q)]
        if (dx > 0 && dy > 0) c += (vaha * dx * dy) / (4 * w * h)
      }
      if (c < cena - 1e-9) ((cena = c), (naj = [x, y]))
    }
  return naj
}

// ── Text na podklad ──
export interface Riadok {
  readonly t: string
  /** Veľkosť písma a výška základnej čiary od stredu. */
  readonly v: number
  readonly y: number
  readonly w: number
}
export interface Rozlozenie {
  readonly riadky: readonly Riadok[]
  readonly w: number
  readonly h: number
}
export type Meraj = (text: string, velkost: number) => number
export const MENSI = 0.64
/** Rozdelí text na riadky nie širšie než `najviac`. Slovo, ktoré sa nezmestí ani samo, sa zmenší s celým textom. */
export function rozloz(text: string, v: number, najviac: number, nadpis: boolean, meraj: Meraj): Rozlozenie {
  const odseky = text.replace(/\r/g, '').split('\n').map((o) => o.replace(/[ \t]+/g, ' ').replace(/^ | $/g, '').normalize('NFC'))
  while (odseky.length > 1 && odseky.at(-1) === '') odseky.pop()
  const velkosti = odseky.map((_, i) => (nadpis && i > 0 && odseky.length > 1 ? v * MENSI : v))
  const najslovo = Math.max(...odseky.flatMap((o, i) => o.split(' ').map((s) => meraj(s, velkosti[i]!))))
  if (najslovo > najviac) return rozloz(text, v * (najviac / najslovo) * 0.995, najviac, nadpis, meraj)
  const zalom = (o: string, q: number, sirka: number): string[] => {
    const v: string[] = []
    let r = ''
    for (const s of o.split(' ')) {
      const skus = r ? `${r} ${s}` : s
      if (r && meraj(skus, q) > sirka) (v.push(r), (r = s))
      else r = skus
    }
    return [...v, r]
  }
  const riadky: { t: string; v: number; w: number; medzera: number }[] = []
  odseky.forEach((o, i) => {
    const q = velkosti[i]!
    let kusy = zalom(o, q, najviac)
    // Riadky odseku majú byť podobne dlhé, aby na konci neostalo jedno slovo.
    if (kusy.length > 1)
      for (let w = najviac * 0.96; w > najviac * 0.4; w *= 0.96) {
        const uzsie = zalom(o, q, w)
        if (uzsie.length > kusy.length || uzsie.some((x) => meraj(x, q) > w)) break
        kusy = uzsie
      }
    for (const t of kusy) riadky.push({ t, v: q, w: meraj(t, q), medzera: 0 })
    // Nadpis má pod sebou viac vzduchu.
    if (i === 0 && nadpis && odseky.length > 1) riadky.at(-1)!.medzera = v * 0.16
  })
  const RIADOK = 1.2
  const h = riadky.reduce((a, r) => a + r.v * RIADOK + r.medzera, 0)
  let y = -h / 2
  return {
    riadky: riadky.map((r) => {
      const x = { t: r.t, v: r.v, w: r.w, y: y + r.v * 0.93 }
      y += r.v * RIADOK + r.medzera
      return x
    }),
    w: Math.max(...riadky.map((r) => r.w)),
    h,
  }
}
/** Najväčšie písmo, pri ktorom sa celý text zmestí do kruhu s polomerom `r`. */
export function doKruhu(text: string, r: number, nadpis: boolean, meraj: Meraj): Rozlozenie {
  let naj: Rozlozenie | undefined
  for (const podiel of [1.86, 1.72, 1.55, 1.36, 1.15]) {
    for (let v = r * 0.58; v > r * 0.07; v *= 0.95) {
      if (naj && v <= naj.riadky[0]!.v) break
      const o = rozloz(text, v, r * podiel, nadpis, meraj)
      const sadne = o.riadky.every((x) => Math.hypot(x.w / 2, Math.max(Math.abs(x.y - x.v * 0.78), Math.abs(x.y + x.v * 0.2))) <= r)
      if (sadne && o.riadky[0]!.v >= v * 0.99) {
        naj = o
        break
      }
    }
  }
  return naj ?? rozloz(text, r * 0.07, r * 1.5, nadpis, meraj)
}

// ── Vlastné nálepky ──
/** Ťah: farba z tvorivých pasteliek (0 = guma), hrúbka, vyplnená plocha, body v štvorci −1000 až 1000. */
export interface TahNalepky {
  readonly f: number
  readonly h: number
  readonly p: boolean
  readonly b: readonly number[]
}
export interface VlastnaNalepka {
  readonly id: string
  readonly t: readonly TahNalepky[]
  /** Stred kresby a zväčšenie, pri ktorom vyplní celú nálepku. */
  readonly o: readonly [x: number, y: number, z: number]
  /** Zmazaná z ponuky, ale ešte je na niektorej pohľadnici. */
  readonly skryta?: true
}
export const NAJVIAC_BODOV = 2400
export const HRUBKY = [26, 52, 96, 170] as const

/** Kresba sa vystredí a zväčší, aby nálepka nebola v prázdnom štvorci. Guma sa neráta. */
export function vyrez(t: readonly TahNalepky[]): VlastnaNalepka['o'] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const q of t)
    if (q.f > 0)
      for (let i = 0; i < q.b.length; i += 2) {
        const [x, y, r] = [q.b[i]!, q.b[i + 1]!, HRUBKY[q.h]! / 2]
        ;[x0, y0, x1, y1] = [Math.min(x0, x - r), Math.min(y0, y - r), Math.max(x1, x + r), Math.max(y1, y + r)]
      }
  if (x1 < x0) return [0, 0, 1]
  return [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2), Math.round(Math.min(6, 1980 / Math.max(x1 - x0, y1 - y0, 60)) * 1000) / 1000]
}

// ── Uloženie ──
const cislo = (x: unknown, od: number, po: number, inak: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(po, Math.max(od, x)) : inak)
const zo = <T,>(x: unknown, medzi: readonly T[], inak: T): T => (medzi.includes(x as T) ? (x as T) : inak)
const jeObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const RASTLINY: readonly Rastlina[] = [...MENA_KVETOV, ...MENA_VETVICIEK]

function rozbalVec(x: unknown, k: Karta): Vec | undefined {
  if (!jeObjekt(x)) return undefined
  const d = x['d']
  if (d !== 'n' && d !== 'v' && d !== 't' && d !== 'k' && d !== 'e') return undefined
  const zaklad = { x: cislo(x['x'], 0, sirka(k), sirka(k) / 2), y: cislo(x['y'], 0, vyska(k), vyska(k) / 2), v: naMedze(d, cislo(x['v'], 0, 5000, d === 't' ? 60 : 300)), u: cislo(x['u'], -180, 180, 0), zr: x['zr'] === true }
  if (d === 'n') return MENA_NALEPIEK.includes(x['i'] as IdNalepky) ? { d, ...zaklad, i: x['i'] as IdNalepky, f: Math.round(cislo(x['f'], -1, FARBY.length - 1, -1)) } : undefined
  if (d === 'v') return typeof x['i'] === 'string' ? { d, ...zaklad, i: x['i'] } : undefined
  const pismo: Pismo = { t: typeof x['t'] === 'string' ? x['t'].slice(0, NAJVIAC_ZNAKOV) : '', a: zo(x['a'], MENA_ATRAMENTOV, 'tmava'), rez: zo(x['rez'], REZY, 'silny'), nadpis: x['nadpis'] !== false, kam: zo(x['kam'], ZAROVNANIA, 'stred') }
  if (d === 't') return pismo.t.trim() === '' ? undefined : { d, ...zaklad, ...pismo, p: zo(x['p'], STITKY, 'listok'), pf: zo(x['pf'], FARBY_PAPIERA, 'biela') }
  // Poradie rastlín rozhoduje o skladbe, preto ostáva, aké bolo.
  const druhy = Array.isArray(x['druhy']) ? [...new Set(x['druhy'] as unknown[])].filter((r): r is Rastlina => RASTLINY.includes(r as Rastlina)) : []
  return { d, ...zaklad, ...pismo, druhy: druhy.length > 0 ? druhy : ['ruza', 'eukalypt'], hustota: zo(x['hustota'], HUSTOTY, 1), ladenie: zo(x['ladenie'], LADENIA, 'prirodne'), zarodok: Math.round(cislo(x['zarodok'], 0, 4294967295, 1)), stuha: Math.round(cislo(x['stuha'], -1, FARBY.length - 1, -1)) }
}
function rozbalKartu(x: unknown): Karta | undefined {
  if (!jeObjekt(x) || typeof x['id'] !== 'string' || !Array.isArray(x['veci'])) return undefined
  const p = jeObjekt(x['p']) ? x['p'] : {}
  const k: Karta = {
    id: x['id'],
    cas: cislo(x['cas'], 0, Number.MAX_SAFE_INTEGER, 0),
    pre: zo(x['pre'], PRILEZITOSTI, 'prazdna'),
    naSirku: x['naSirku'] === true,
    p: { f: zo(p['f'], FARBY_PAPIERA, 'kremova'), v: zo(p['v'], VZORY, 'ziadny'), r: zo(p['r'], RAMY, 'ziadny'), t: zo(p['t'], TRHANIA, 'ziadny'), tf: zo(p['tf'], FARBY_PAPIERA, 'biela'), tv: zo(p['tv'], VZORY, 'ziadny') },
    veci: [],
  }
  return { ...k, veci: x['veci'].slice(0, NAJVIAC_VECI).flatMap((v) => rozbalVec(v, k) ?? []) }
}
/** Z uloženia v zariadení; čomu nerozumie, to vynechá. Najnovšia je prvá. */
export function rozbalKarty(x: unknown): readonly Karta[] {
  const zoznam = jeObjekt(x) && Array.isArray(x['karty']) ? x['karty'] : []
  const videne = new Set<string>()
  return zoznam.flatMap((y) => rozbalKartu(y) ?? []).filter((k) => !videne.has(k.id) && videne.add(k.id)).slice(0, NAJVIAC_KARIET)
}
export const zbalKarty = (karty: readonly Karta[]): { readonly karty: readonly Karta[] } => ({ karty })
/** Zmenená pohľadnica ide navrch; najstaršia, ktorá sa už nezmestí, vypadne. */
export const zarad = (karty: readonly Karta[], k: Karta): readonly Karta[] => [k, ...karty.filter((x) => x.id !== k.id)].slice(0, NAJVIAC_KARIET)

export function rozbalNalepky(x: unknown): readonly VlastnaNalepka[] {
  const zoznam = jeObjekt(x) && Array.isArray(x['nalepky']) ? x['nalepky'] : []
  return zoznam.flatMap((n): VlastnaNalepka[] => {
    if (!jeObjekt(n) || typeof n['id'] !== 'string' || !Array.isArray(n['t'])) return []
    let bodov = 0
    const t = n['t'].flatMap((q): TahNalepky[] => {
      if (!jeObjekt(q) || !Array.isArray(q['b'])) return []
      const b = (q['b'] as unknown[]).map((c) => Math.round(cislo(c, -1000, 1000, 0)))
      if (b.length < 2 || b.length % 2 || (bodov += b.length / 2) > NAJVIAC_BODOV) return []
      return [{ f: Math.round(cislo(q['f'], 0, 60, 1)), h: Math.round(cislo(q['h'], 0, HRUBKY.length - 1, 1)), p: q['p'] === true, b }]
    })
    return t.length > 0 ? [{ id: n['id'], t, o: vyrez(t), ...(n['skryta'] === true ? { skryta: true as const } : {}) }] : []
  })
}
/** Zmazané nálepky, ktoré už nie sú na žiadnej pohľadnici, môžu preč. */
export const upracNalepky = (nalepky: readonly VlastnaNalepka[], karty: readonly Karta[]): readonly VlastnaNalepka[] => nalepky.filter((n) => !n.skryta || karty.some((k) => k.veci.some((v) => v.d === 'v' && v.i === n.id)))

export const druh = (i: IdNalepky): Druh => NALEPKY[i]
export const jePrazdna = (k: Karta): boolean => k.veci.length === 0
