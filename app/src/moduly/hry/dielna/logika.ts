// SPDX-License-Identifier: MPL-2.0
// Fyzika Dielne. Pevný krok 1/240 s a len sčítanie, násobenie, delenie a odmocnina, ktoré má každé zariadenie rovnaké do
// posledného bitu: ten istý stroj preto dopadne všade rovnako. Žiadna náhoda, žiadne hodiny, žiadne Math.sin ani hypot.
// Loptičky sú kruhy, všetko ostatné otočené kvádre; hojdačka a domino majú jediný pohyb, otáčanie okolo svojho bodu.

export const SIRKA = 100
export const VYSKA = 130
/** Doska pracovného stola, nižšie nič nespadne. */
export const STOL = 126
export const KROK = 1 / 240
const TIAZ = 140
const NAJRYCHLEJSIE = 200

export const DRUHY = ['rampa', 'pruzina', 'trampolina', 'pas', 'vetrak', 'domino', 'hojdacka', 'balonik', 'tlacidlo'] as const
export type Druh = (typeof DRUHY)[number]

/** Súčiastka na stene: stred, uhol v stupňoch v smere hodín. Pri páse a hojdačke uhol 180 znamená opačný smer. */
export interface Suciastka {
  readonly druh: Druh
  readonly x: number
  readonly y: number
  readonly uhol: number
}
/** Pevná súčiastka levelu; s `okruh` stojí, kým niečo nestlačí tlačidlo toho istého okruhu. */
export type Pevna = Suciastka & { readonly okruh?: number }
/** Drevený kváder na stene: stred, šírka, výška, uhol. */
export type Stena = readonly [x: number, y: number, sirka: number, vyska: number, uhol?: number]
export interface Dvierka {
  readonly x: number
  readonly y: number
  readonly sirka: number
  readonly uhol?: number
  readonly okruh?: number
}
export interface Scena {
  readonly lopta: readonly [number, number]
  /** Stred dna košíka. */
  readonly kosik: readonly [number, number]
  readonly steny?: readonly Stena[]
  readonly pevne?: readonly Pevna[]
  readonly zavazia?: readonly (readonly [number, number])[]
  readonly dvierka?: readonly Dvierka[]
}

/** Polovica šírky a výšky, po koľkých stupňoch sa otáča a koľko má rôznych polôh. */
export const TVARY: Readonly<Record<Druh, { readonly hw: number; readonly hh: number; readonly po: number; readonly poloh: number }>> = {
  rampa: { hw: 13, hh: 1.3, po: 15, poloh: 12 },
  pruzina: { hw: 4.6, hh: 5, po: 15, poloh: 24 },
  trampolina: { hw: 10, hh: 3, po: 15, poloh: 24 },
  pas: { hw: 14, hh: 3, po: 180, poloh: 2 },
  vetrak: { hw: 4, hh: 7, po: 45, poloh: 8 },
  domino: { hw: 17, hh: 6, po: 0, poloh: 1 },
  hojdacka: { hw: 18, hh: 8, po: 180, poloh: 2 },
  balonik: { hw: 5, hh: 5.6, po: 0, poloh: 1 },
  tlacidlo: { hw: 4, hh: 2, po: 90, poloh: 4 },
}
export const KOSIK = { hw: 8, v: 12, stena: 0.9 } as const
export const LOPTA_R = 3.2
export const ZAVAZIE_R = 3.8
const PAS_RYCHLOST = 36
export const DOSAH_VETRA = 52
export const SIRKA_VETRA = 8
const PRUZINA_SILA = 138
export const DOMINO = { kolko: 5, sirka: 1.9, vyska: 9.4, rozostup: 6.5, zakladna: 5.1 } as const
export const SKLON_HOJDACKY = 0.36

const PI = 3.141592653589793
/** Sínus mnohočlenom: výsledok je na každom zariadení rovnaký, Math.sin to nesľubuje. */
export function sinus(a: number): number {
  let x = a - Math.floor(a / (2 * PI)) * 2 * PI
  let z = 1
  if (x > PI) {
    x -= PI
    z = -1
  }
  if (x > PI / 2) x = PI - x
  const q = x * x
  return z * x * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - q / 156))))))
}
export const kosinus = (a: number): number => sinus(a + PI / 2)
export const stupne = (u: number): number => (u * PI) / 180

export type DruhTelesa = 'lopta' | 'zavazie' | 'balonik'
export interface Teleso {
  readonly druh: DruhTelesa
  readonly r: number
  readonly m: number
  x: number
  y: number
  vx: number
  vy: number
  uhol: number
  w: number
  /** Poloha o krok skôr, aby sa kreslilo plynulo aj na rýchlejšom displeji. */
  px: number
  py: number
  puhol: number
}
interface Kvader {
  x: number
  y: number
  hw: number
  hh: number
  c: number
  s: number
  /** Koľko z rýchlosti sa pri náraze vráti. */
  e: number
  mi: number
}
export interface Hojdacka {
  readonly suciastka: number
  readonly x: number
  readonly y: number
  uhol: number
  puhol: number
  w: number
}
export interface Kocka {
  readonly suciastka: number
  readonly x: number
  readonly y: number
  uhol: number
  puhol: number
  w: number
  readonly posledna: -1 | 0 | 1
}
export type DruhUdalosti = 'naraz' | 'pruzina' | 'trampolina' | 'domino' | 'tlacidlo' | 'hojdacka' | 'kosik'
export interface Udalost {
  readonly co: DruhUdalosti
  readonly x: number
  readonly y: number
  /** 0 až 1 */
  readonly sila: number
  /** Súčiastka, ktorej sa to stalo; pri náraze teleso. */
  readonly kto: number
  readonly nx: number
  readonly ny: number
}
export interface Svet {
  krokov: number
  readonly suciastky: readonly Pevna[]
  readonly kosik: readonly [number, number]
  readonly telesa: Teleso[]
  readonly hojdacky: Hojdacka[]
  readonly kocky: Kocka[]
  readonly dvierka: readonly Dvierka[]
  /** Okruhy, ktoré majú tlačidlo, a v ktorom kroku ho niečo stlačilo (-1 = ešte nie). */
  readonly okruhy: Map<number, number>
  stav: 'bezi' | 'hotovo' | 'ticho'
  udalosti: Udalost[]
  vKosiku: number
  ticho: number
  readonly pevne: readonly Kvader[]
  readonly tlacidla: readonly { readonly suciastka: number; readonly okruh: number; readonly x: number; readonly y: number; readonly c: number; readonly s: number }[]
}

const kvader = (x: number, y: number, hw: number, hh: number, uhol = 0, e = 0.32, mi = 0.55): Kvader => ({ x, y, hw, hh, c: kosinus(stupne(uhol)), s: sinus(stupne(uhol)), e, mi })
const teleso = (druh: DruhTelesa, x: number, y: number, r: number, m: number): Teleso => ({ druh, r, m, x, y, vx: 0, vy: 0, uhol: 0, w: 0, px: x, py: y, puhol: 0 })

/** Ide zariadenie s týmto okruhom? Bez tlačidla beží od začiatku. */
export const zapnute = (svet: Pick<Svet, 'okruhy'>, okruh = 0): boolean => (svet.okruhy.get(okruh) ?? 0) >= 0

/** Poradie súčiastok podľa druhu a miesta, aby nezáležalo na tom, v akom poradí ich človek kládol. */
const poradie = (a: Suciastka, b: Suciastka) => DRUHY.indexOf(a.druh) - DRUHY.indexOf(b.druh) || a.x - b.x || a.y - b.y || a.uhol - b.uhol

export function novySvet(scena: Scena, stroj: readonly Suciastka[]): Svet {
  const suciastky: Pevna[] = [...(scena.pevne ?? []), ...[...stroj].sort(poradie)]
  const [kx, ky] = scena.kosik
  const pevne: Kvader[] = [
    kvader(SIRKA / 2, STOL + 20, SIRKA, 20, 0, 0.3, 0.5),
    kvader(SIRKA / 2, -20, SIRKA, 20),
    kvader(-20, VYSKA / 2, 20, VYSKA),
    kvader(SIRKA + 20, VYSKA / 2, 20, VYSKA),
    kvader(kx - KOSIK.hw, ky - KOSIK.v / 2, KOSIK.stena, KOSIK.v / 2, 0, 0.12, 0.7),
    kvader(kx + KOSIK.hw, ky - KOSIK.v / 2, KOSIK.stena, KOSIK.v / 2, 0, 0.12, 0.7),
    // Dno je vystlané, aby loptička z košíka vykúkala.
    kvader(kx, ky - 2.3, KOSIK.hw, 2.3, 0, 0, 1),
    ...(scena.steny ?? []).map(([x, y, w, h, u = 0]) => kvader(x, y, w / 2, h / 2, u)),
  ]
  const telesa = [teleso('lopta', scena.lopta[0], scena.lopta[1], LOPTA_R, 1), ...(scena.zavazia ?? []).map(([x, y]) => teleso('zavazie', x, y, ZAVAZIE_R, 4))]
  const hojdacky: Hojdacka[] = []
  const kocky: Kocka[] = []
  const tlacidla: Svet['tlacidla'][number][] = []
  const okruhy = new Map<number, number>()
  for (const p of suciastky) if (p.okruh !== undefined) okruhy.set(p.okruh, -1)
  suciastky.forEach(({ druh, x, y, uhol, okruh = 0 }, i) => {
    if (druh === 'rampa') pevne.push(kvader(x, y, TVARY.rampa.hw, TVARY.rampa.hh, uhol, 0.28, 0.6))
    else if (druh === 'balonik') telesa.push(teleso('balonik', x, y, 5, 0.25))
    else if (druh === 'hojdacka') {
      const u = uhol === 180 ? SKLON_HOJDACKY : -SKLON_HOJDACKY
      hojdacky.push({ suciastka: i, x, y, uhol: u, puhol: u, w: 0 })
      pevne.push(kvader(x, y + 5.2, 2.2, 2.8))
    } else if (druh === 'domino') {
      pevne.push(kvader(x, y + DOMINO.zakladna, TVARY.domino.hw, 0.9))
      for (let j = 0; j < DOMINO.kolko; j++) {
        kocky.push({ suciastka: i, x: x + (j - (DOMINO.kolko - 1) / 2) * DOMINO.rozostup, y: y + DOMINO.zakladna - 0.9, uhol: 0, puhol: 0, w: 0, posledna: j === 0 ? -1 : j === DOMINO.kolko - 1 ? 1 : 0 })
      }
    } else if (druh === 'tlacidlo') {
      const k = kvader(x, y, TVARY.tlacidlo.hw, TVARY.tlacidlo.hh - 0.5, uhol)
      pevne.push(k)
      tlacidla.push({ suciastka: i, okruh, x, y, c: k.c, s: k.s })
      okruhy.set(okruh, -1)
    }
  })
  return { krokov: 0, suciastky, kosik: scena.kosik, telesa, hojdacky, kocky, dvierka: scena.dvierka ?? [], okruhy, stav: 'bezi', udalosti: [], vKosiku: 0, ticho: 0, pevne, tlacidla }
}

/** Dotyk kruhu s kvádrom: smer od kvádra, hĺbka a miesto. Jeden spoločný záznam, aby sa pri hre nič neprideľovalo. */
const dotyk = { nx: 0, ny: 0, hlbka: 0, x: 0, y: 0, lx: 0, ly: 0 }
function dotkniSa(x: number, y: number, r: number, k: Kvader): boolean {
  const [dx, dy] = [x - k.x, y - k.y]
  const lx = dx * k.c + dy * k.s
  const ly = dy * k.c - dx * k.s
  let [qx, qy] = [Math.max(-k.hw, Math.min(k.hw, lx)), Math.max(-k.hh, Math.min(k.hh, ly))]
  let [nx, ny, hlbka] = [0, 0, 0]
  if (qx === lx && qy === ly) {
    const [pox, poy] = [k.hw - Math.abs(lx), k.hh - Math.abs(ly)]
    if (pox < poy) {
      nx = lx < 0 ? -1 : 1
      qx = nx * k.hw
      hlbka = pox + r
    } else {
      ny = ly < 0 ? -1 : 1
      qy = ny * k.hh
      hlbka = poy + r
    }
  } else {
    const [ox, oy] = [lx - qx, ly - qy]
    const d2 = ox * ox + oy * oy
    if (d2 >= r * r) return false
    const d = Math.sqrt(d2)
    nx = ox / d
    ny = oy / d
    hlbka = r - d
  }
  dotyk.lx = nx
  dotyk.ly = ny
  dotyk.nx = nx * k.c - ny * k.s
  dotyk.ny = nx * k.s + ny * k.c
  dotyk.x = k.x + qx * k.c - qy * k.s
  dotyk.y = k.y + qx * k.s + qy * k.c
  dotyk.hlbka = hlbka
  return true
}

interface Otacave {
  readonly x: number
  readonly y: number
  w: number
}
/** Náraz telesa v mieste `dotyk`; `pas` je rýchlosť povrchu po obvode, `os` otáčavá súčiastka a jej zotrvačnosť. */
function odraz(svet: Svet, t: Teleso, e: number, mi: number, pas = 0, os?: Otacave, zotrvacnost = 1): number {
  const { nx, ny, hlbka, x, y } = dotyk
  const [tx, ty] = [-ny, nx]
  let [ux, uy] = [pas * tx, pas * ty]
  let rn = 0
  if (os) {
    const [ox, oy] = [x - os.x, y - os.y]
    ux -= os.w * oy
    uy += os.w * ox
    rn = ox * ny - oy * nx
  }
  t.x += nx * hlbka
  t.y += ny * hlbka
  const [rx, ry] = [t.vx - ux, t.vy - uy]
  const vn = rx * nx + ry * ny
  if (vn >= 0) return 0
  const pruzne = vn < -14 ? e : 0
  const jn = (-(1 + pruzne) * vn) / (1 / t.m + (rn * rn) / zotrvacnost)
  t.vx += (jn * nx) / t.m
  t.vy += (jn * ny) / t.m
  if (os) os.w -= (rn * jn) / zotrvacnost
  const najviac = mi * jn
  if (pas !== 0) {
    // Rebrá pásu loptičku nesú, po hladkom by sa len gúľala na mieste.
    const jt = Math.max(-najviac, Math.min(najviac, -(rx * tx + ry * ty) * t.m))
    t.vx += (jt * tx) / t.m
    t.vy += (jt * ty) / t.m
    t.w *= 0.985
    return -vn
  }
  // Trenie loptičku roztočí: kto sa gúľa, ten sa nešmýka.
  const sklz = rx * tx + ry * ty - t.w * t.r
  const jt = Math.max(-najviac, Math.min(najviac, (-sklz * t.m) / 3.5))
  t.vx += (jt * tx) / t.m
  t.vy += (jt * ty) / t.m
  t.w -= (2.5 * jt) / (t.m * t.r)
  if (vn < -16) svet.udalosti.push({ co: 'naraz', x, y, sila: Math.min(1, -vn / 130), kto: svet.telesa.indexOf(t), nx, ny })
  return -vn
}

const pomocny: Kvader = kvader(0, 0, 1, 1)
/** Kváder pripojený k otočenému bodu: miestna poloha, polovičné rozmery. */
function naOsi(ox: number, oy: number, c: number, s: number, lx: number, ly: number, hw: number, hh: number): Kvader {
  pomocny.x = ox + lx * c - ly * s
  pomocny.y = oy + lx * s + ly * c
  pomocny.hw = hw
  pomocny.hh = hh
  pomocny.c = c
  pomocny.s = s
  return pomocny
}

/** Pretne úsečka kváder? Stena aj rampa vietor zastavia. */
function zacloni(ax: number, ay: number, bx: number, by: number, k: Kvader): boolean {
  const mier = (x: number, y: number) => [(x - k.x) * k.c + (y - k.y) * k.s, (y - k.y) * k.c - (x - k.x) * k.s] as const
  const [a, b] = [mier(ax, ay), mier(bx, by)]
  let [od, po] = [0, 1]
  for (const [i, h] of [[0, k.hw], [1, k.hh]] as const) {
    const d = b[i] - a[i]
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(a[i]) > h) return false
      continue
    }
    const [t1, t2] = [(-h - a[i]) / d, (h - a[i]) / d]
    od = Math.max(od, Math.min(t1, t2))
    po = Math.min(po, Math.max(t1, t2))
    if (od > po) return false
  }
  return true
}

function vietor(svet: Svet, t: Teleso): void {
  for (const f of svet.suciastky) {
    if (f.druh !== 'vetrak' || !zapnute(svet, f.okruh)) continue
    const [c, s] = [kosinus(stupne(f.uhol)), sinus(stupne(f.uhol))]
    const [dx, dy] = [t.x - f.x, t.y - f.y]
    const dopredu = dx * c + dy * s - TVARY.vetrak.hw
    const bokom = Math.abs(dy * c - dx * s)
    if (dopredu < 0 || dopredu > DOSAH_VETRA || bokom > SIRKA_VETRA + t.r * 0.5) continue
    if (svet.pevne.some((k) => zacloni(f.x + c * 5, f.y + s * 5, t.x, t.y, k))) continue
    // Vzduch sa s diaľkou spomaľuje a teleso ťahá, len kým je rýchlejší než ono.
    const fuka = 150 * (1 - (dopredu / DOSAH_VETRA) * 0.72) * (bokom > SIRKA_VETRA * 0.6 ? 0.7 : 1)
    const rozdiel = fuka - (t.vx * c + t.vy * s)
    if (rozdiel <= 0) continue
    const a = (rozdiel * (t.druh === 'zavazie' ? 0.5 : t.druh === 'balonik' ? 4 : 2.5)) * KROK
    t.vx += a * c
    t.vy += a * s
  }
}

const ZOTRVACNOST_HOJDACKY = 260
const ZOTRVACNOST_KOCKY = 14

function hybHojdacky(svet: Svet): void {
  for (const h of svet.hojdacky) {
    h.puhol = h.uhol
    h.w *= 0.9992
    h.uhol += h.w * KROK
    if (Math.abs(h.uhol) > SKLON_HOJDACKY) {
      const strana = h.uhol < 0 ? -1 : 1
      h.uhol = strana * SKLON_HOJDACKY
      if (h.w * strana > 1) svet.udalosti.push({ co: 'hojdacka', x: h.x + strana * 15, y: h.y + 6, sila: Math.min(1, (h.w * strana) / 8), kto: h.suciastka, nx: 0, ny: -1 })
      h.w *= h.w * strana > 0 ? -0.12 : 1
    }
  }
}

/** Domino sa prevažuje cez svoju hranu: kým neprejde ťažiskom, vráti sa, potom už padá a potlačí ďalšie. */
function hybKocky(svet: Svet): void {
  const { sirka, vyska, rozostup } = DOMINO
  const { kocky } = svet
  for (let i = 0; i < kocky.length; i++) {
    const k = kocky[i]!
    k.puhol = k.uhol
    if (k.uhol === 0 && k.w === 0) continue
    const strana = k.uhol > 0 || (k.uhol === 0 && k.w > 0) ? 1 : -1
    const predtym = Math.abs(k.uhol)
    k.w += strana * 9.5 * (sinus(Math.abs(k.uhol)) - (sirka / vyska) * kosinus(Math.abs(k.uhol))) * 2.4 * KROK * 3
    k.uhol += k.w * KROK
    if (k.uhol * strana < 0) {
      k.uhol = 0
      k.w = 0
      continue
    }
    const najviac = k.posledna === strana ? PI / 2 : 1.28
    if (Math.abs(k.uhol) >= najviac) {
      if (predtym < najviac) svet.udalosti.push({ co: 'domino', x: k.x + strana * 6, y: k.y, sila: 0.35, kto: k.suciastka, nx: 0, ny: -1 })
      k.uhol = strana * najviac
      k.w = 0
    }
    if (k.posledna === strana) continue
    const dalsia = kocky[i + strana]!
    // Roh padajúceho sa oprie o bok susedného a ťahá ho so sebou.
    const u = Math.abs(k.uhol)
    const [rx, ry] = [sirka / 2 + vyska * sinus(u), vyska * kosinus(u)]
    const medzera = rozostup - sirka / 2
    if (rx <= medzera) continue
    const treba = Math.min(najviac, (rx - medzera) / Math.max(1.5, ry))
    const jeho = dalsia.uhol * strana
    if (jeho < treba && jeho < 1.1) {
      if (jeho === 0) svet.udalosti.push({ co: 'domino', x: dalsia.x, y: dalsia.y - ry, sila: 0.6, kto: k.suciastka, nx: 0, ny: -1 })
      dalsia.uhol = strana * treba
      const spolu = (k.w * strana + Math.max(0, dalsia.w * strana)) * 0.62
      if (dalsia.w * strana < spolu) {
        dalsia.w = strana * Math.max(1.6, spolu)
        k.w = strana * Math.min(k.w * strana, spolu)
      }
    }
  }
}

/** Jeden krok sveta (1/240 s). Mení `svet`; `svet.udalosti` si volajúci po sebe vyprázdni. */
export function krok(svet: Svet): void {
  svet.krokov++
  const { telesa } = svet
  for (const t of telesa) {
    t.px = t.x
    t.py = t.y
    t.puhol = t.uhol
    t.vy += (t.druh === 'balonik' ? -46 : TIAZ) * KROK
    if (t.druh === 'balonik') {
      t.vx -= t.vx * 1.7 * KROK
      t.vy -= t.vy * 1.7 * KROK
      t.w -= t.w * 3 * KROK
    }
    vietor(svet, t)
    const v2 = t.vx * t.vx + t.vy * t.vy
    if (v2 > NAJRYCHLEJSIE * NAJRYCHLEJSIE) {
      const q = NAJRYCHLEJSIE / Math.sqrt(v2)
      t.vx *= q
      t.vy *= q
    }
    t.x += t.vx * KROK
    t.y += t.vy * KROK
    t.uhol += t.w * KROK
  }
  hybHojdacky(svet)
  hybKocky(svet)

  for (const t of telesa) {
    let naZemi = false
    for (const k of svet.pevne) {
      if (!dotkniSa(t.x, t.y, t.r, k)) continue
      naZemi = true
      odraz(svet, t, t.druh === 'balonik' ? 0.5 : k.e * (t.druh === 'zavazie' ? 0.5 : 1), k.mi)
    }
    for (const d of svet.dvierka) {
      if (zapnute(svet, d.okruh) && svet.okruhy.has(d.okruh ?? 0)) continue
      const u = stupne(d.uhol ?? 0)
      if (dotkniSa(t.x, t.y, t.r, naOsi(d.x, d.y, kosinus(u), sinus(u), 0, 0, d.sirka / 2, 1))) odraz(svet, t, 0.1, 0.6)
    }
    for (let i = 0; i < svet.suciastky.length; i++) {
      const p = svet.suciastky[i]!
      const tvar = TVARY[p.druh]
      const [dx, dy, dost] = [t.x - p.x, t.y - p.y, tvar.hw + tvar.hh + t.r]
      if (dx * dx + dy * dy > dost * dost) continue
      if (p.druh === 'pas') {
        const os = Math.max(-11, Math.min(11, dx))
        const [ox, d] = [dx - os, Math.sqrt((dx - os) * (dx - os) + dy * dy)]
        if (d >= t.r + tvar.hh || d === 0) continue
        dotyk.nx = ox / d
        dotyk.ny = dy / d
        dotyk.hlbka = t.r + tvar.hh - d
        dotyk.x = p.x + os + dotyk.nx * tvar.hh
        dotyk.y = p.y + dotyk.ny * tvar.hh
        odraz(svet, t, 0.1, 0.9, zapnute(svet, p.okruh) ? (p.uhol === 180 ? -PAS_RYCHLOST : PAS_RYCHLOST) : 0)
      } else if (p.druh === 'pruzina' || p.druh === 'trampolina' || p.druh === 'vetrak') {
        const u = stupne(p.uhol)
        const [c, s] = [kosinus(u), sinus(u)]
        if (!dotkniSa(t.x, t.y, t.r, naOsi(p.x, p.y, c, s, 0, 0, tvar.hw, tvar.hh))) continue
        const navrch = dotyk.ly < -0.7
        const sila = -(t.vx * dotyk.nx + t.vy * dotyk.ny)
        if (p.druh === 'pruzina' && navrch && t.druh !== 'zavazie') {
          // Pružina vystrelí vždy rovnako silno, smer určuje jej natočenie.
          t.x += dotyk.nx * dotyk.hlbka
          t.y += dotyk.ny * dotyk.hlbka
          const bokom = (t.vx * c + t.vy * s) * 0.25
          t.vx = s * PRUZINA_SILA + c * bokom
          t.vy = -c * PRUZINA_SILA + s * bokom
          svet.udalosti.push({ co: 'pruzina', x: dotyk.x, y: dotyk.y, sila: 1, kto: i, nx: dotyk.nx, ny: dotyk.ny })
        } else if (p.druh === 'trampolina' && navrch) {
          odraz(svet, t, t.druh === 'zavazie' ? 0.4 : 0.93, 0.15)
          if (sila > 14) svet.udalosti.push({ co: 'trampolina', x: dotyk.x, y: dotyk.y, sila: Math.min(1, sila / 120), kto: i, nx: dotyk.nx, ny: dotyk.ny })
        } else odraz(svet, t, 0.25, 0.5)
      }
    }
    for (const h of svet.hojdacky) {
      const [dx, dy] = [t.x - h.x, t.y - h.y]
      if (dx * dx + dy * dy > 625) continue
      const [c, s] = [kosinus(h.uhol), sinus(h.uhol)]
      for (const [lx, ly, hw, hh] of CASTI_HOJDACKY) if (dotkniSa(t.x, t.y, t.r, naOsi(h.x, h.y, c, s, lx, ly, hw, hh))) odraz(svet, t, 0.05, 0.6, 0, h, ZOTRVACNOST_HOJDACKY)
    }
    for (const k of svet.kocky) {
      const [dx, dy] = [t.x - k.x, t.y - k.y]
      if (dx * dx + dy * dy > 225) continue
      if (!dotkniSa(t.x, t.y, t.r, kvaderKocky(k))) continue
      const hrana = { x: k.x + (k.uhol < 0 || (k.uhol === 0 && dotyk.nx > 0) ? -0.95 : 0.95), y: k.y, w: k.w }
      odraz(svet, t, 0.1, 0.06, 0, hrana, ZOTRVACNOST_KOCKY)
      if (k.uhol === 0) {
        if (Math.abs(hrana.w) > 0.25) {
          k.w = hrana.w
          if (Math.abs(hrana.w) > 1) svet.udalosti.push({ co: 'domino', x: dotyk.x, y: dotyk.y, sila: 0.7, kto: k.suciastka, nx: 0, ny: -1 })
        }
      } else if (Math.abs(k.uhol) < 1.2) k.w = hrana.w
    }
    if (naZemi && t.druh !== 'balonik') {
      // Valivý odpor: na rovine sa loptička raz zastaví.
      const v = Math.sqrt(t.vx * t.vx + t.vy * t.vy)
      const q = v > 0 ? Math.max(0, 1 - (5 * KROK) / v) : 0
      t.vx *= q
      t.vy *= q
      t.w *= q
    }
  }
  for (let i = 0; i < telesa.length; i++) {
    for (let j = i + 1; j < telesa.length; j++) {
      const [a, b] = [telesa[i]!, telesa[j]!]
      const [dx, dy, r] = [b.x - a.x, b.y - a.y, a.r + b.r]
      const d2 = dx * dx + dy * dy
      if (d2 >= r * r || d2 === 0) continue
      const d = Math.sqrt(d2)
      const [nx, ny] = [dx / d, dy / d]
      const spolu = 1 / a.m + 1 / b.m
      const posun = (r - d) / spolu
      a.x -= (nx * posun) / a.m
      a.y -= (ny * posun) / a.m
      b.x += (nx * posun) / b.m
      b.y += (ny * posun) / b.m
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
      if (vn >= 0) continue
      const jn = (-(vn < -14 ? 1.45 : 1) * vn) / spolu
      a.vx -= (jn * nx) / a.m
      a.vy -= (jn * ny) / a.m
      b.vx += (jn * nx) / b.m
      b.vy += (jn * ny) / b.m
      if (vn < -16) svet.udalosti.push({ co: 'naraz', x: a.x + nx * a.r, y: a.y + ny * a.r, sila: Math.min(1, -vn / 130), kto: i, nx: -nx, ny: -ny })
    }
  }
  stlacTlacidla(svet)
  skontrolujCiel(svet)
}

/** Doska hojdačky a zarážky na jej koncoch. */
export const CASTI_HOJDACKY = [
  [0, 0, 17, 0.9],
  [-16.4, -2, 0.7, 1.8],
  [16.4, -2, 0.7, 1.8],
] as const

function kvaderKocky(k: Kocka): Kvader {
  const [c, s] = [kosinus(k.uhol), sinus(k.uhol)]
  const hrana = k.uhol < 0 ? -DOMINO.sirka / 2 : DOMINO.sirka / 2
  return naOsi(k.x + hrana, k.y, c, s, -hrana, -DOMINO.vyska / 2, DOMINO.sirka / 2, DOMINO.vyska / 2)
}

function stlacTlacidla(svet: Svet): void {
  for (const b of svet.tlacidla) {
    if (svet.okruhy.get(b.okruh) !== -1) continue
    // Gombík vyčnieva z pätky; stlačí ho čokoľvek, čo sa ho dotkne.
    const gombik: Kvader = { x: b.x + b.s * 2, y: b.y - b.c * 2, hw: 2.9, hh: 1, c: b.c, s: b.s, e: 0, mi: 0 }
    const stlacene = svet.telesa.some((t) => dotkniSa(t.x, t.y, t.r + 0.15, gombik)) || svet.kocky.some((k) => k.uhol !== 0 && rohVKvadri(k, gombik))
    if (!stlacene) continue
    svet.okruhy.set(b.okruh, svet.krokov)
    svet.udalosti.push({ co: 'tlacidlo', x: gombik.x, y: gombik.y, sila: 1, kto: b.suciastka, nx: b.s, ny: -b.c })
  }
}
/** Spadnuté domino sa tlačidla dotkne vrchnou hranou. */
function rohVKvadri(k: Kocka, g: Kvader): boolean {
  const d = kvaderKocky(k)
  const [dx, dy, dc, ds] = [d.x, d.y, d.c, d.s]
  return [-0.5, 0, 0.5, 1].some((t) => [-1, 1].some((b) => {
    const [lx, ly] = [(b * DOMINO.sirka) / 2, (-t * DOMINO.vyska) / 2]
    return dotkniSa(dx + lx * dc - ly * ds, dy + lx * ds + ly * dc, 0.4, g)
  }))
}

function skontrolujCiel(svet: Svet): void {
  const l = svet.telesa[0]!
  const [kx, ky] = svet.kosik
  if (Math.abs(l.x - kx) < KOSIK.hw && l.y < ky && l.y > ky - KOSIK.v + 1.5) {
    if (++svet.vKosiku === 1) svet.udalosti.push({ co: 'kosik', x: l.x, y: l.y, sila: 1, kto: 0, nx: 0, ny: -1 })
    if (svet.vKosiku === 60 && svet.stav === 'bezi') svet.stav = 'hotovo'
  } else svet.vKosiku = 0
  const hybe = svet.telesa.some((t) => t.vx * t.vx + t.vy * t.vy > 9) || svet.hojdacky.some((h) => Math.abs(h.w) > 0.05) || svet.kocky.some((k) => k.w !== 0)
  svet.ticho = hybe ? 0 : svet.ticho + 1
  if (svet.stav === 'bezi' && svet.ticho > 288) svet.stav = 'ticho'
}

/** Celý pokus naraz: pre skúšky a overenie levelov. */
export function odohraj(scena: Scena, stroj: readonly Suciastka[], najviac = 30 / KROK): Svet {
  const svet = novySvet(scena, stroj)
  while (svet.stav === 'bezi' && svet.krokov < najviac) {
    krok(svet)
    svet.udalosti.length = 0
  }
  return svet
}
