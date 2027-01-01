// SPDX-License-Identifier: MPL-2.0
// Kreslenie Staviteľa: svetlo ide zľava zozadu, ľavé steny sú osvetlené, pravé v tieni a mäkký tieň padá doprava. V noci je
// všetko tmavšie a svetlá (okná, fakle, lampy) maľujú svoje kruhy rovno na steny a zem. Nič sa nehýbe samo od seba.

import { doPohladu, type Diel, index, N, type Otocenie, popis, PORADIE, type Sada, type Stavba, type Stlpec, tienNaZem, obal, vyska, zrno, zPohladu } from './logika'

type K = CanvasRenderingContext2D
type Strana = 'h' | 'l' | 'p'
/** Slnko: o koľko políčok sa tieň posunie na jedno podlažie. */
const SA = 0.6
const SB = -0.3
const LUCE = [[0.9, 1.06], [1, 1], [1.1, 0.94], [1, 1.14]] as const

export interface Svetlo {
  readonly a: number
  readonly b: number
  readonly z: number
  readonly r: number
  readonly sila: number
  readonly farba: string
}
/** Padajúci alebo dosadajúci diel: o koľko podlaží je nad svojím miestom a ako je stlačený. */
export interface Pohyb {
  readonly i: number
  readonly kde: number
  readonly nad: number
  readonly prach: number
}
export interface Obraz {
  readonly stavba: Stavba
  readonly sada: Sada
  readonly noc: boolean
  readonly r: Otocenie
  readonly pohyb?: Pohyb | undefined
  /** Zvýraznené políčko v súradniciach stavby. */
  readonly kurzor?: { readonly x: number; readonly y: number; readonly guma: boolean } | undefined
}

const zasobnik = new Map<string, string>()
function odtien(hex: string, f: readonly [number, number, number]): string {
  const kluc = hex + f.join()
  let v = zasobnik.get(kluc)
  if (!v) {
    const n = parseInt(hex.slice(1), 16)
    v = `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.min(255, Math.round(c * f[i]!))).join()})`
    zasobnik.set(kluc, v)
  }
  return v
}
const DEN: Readonly<Record<Strana, readonly [number, number, number]>> = { h: [1.05, 1.03, 0.98], l: [0.98, 0.95, 0.9], p: [0.7, 0.67, 0.75] }
const NOC: Readonly<Record<Strana, readonly [number, number, number]>> = { h: [0.42, 0.47, 0.74], l: [0.36, 0.4, 0.64], p: [0.24, 0.28, 0.48] }

const jeBlok = (d: Diel) => popis(d).v === 1 && !popis(d).vrch
const SVIETI = '#ffcf75'

export class Kreslic {
  private vysky: number[] = []
  private telesa: number[] = []
  private svetla: Svetlo[] = []
  private stlpce: Stlpec[] = []
  private noc = false
  private o!: Obraz
  private ukazka = false
  private vrhace: (readonly (readonly [number, number, number])[])[] = []
  constructor(
    readonly k: K,
    /** Šírka políčka v bodoch plátna. */
    public m: number,
    public x0: number,
    public y0: number,
  ) {}

  // ─────────── roviny ───────────

  private bod(a: number, b: number, z: number): [number, number] {
    return [((a - b) / 2) * this.m + this.x0, ((a + b) / 4 - z / 2) * this.m + this.y0]
  }
  private rovina(s: Strana, a: number, b: number, z: number) {
    const { k, m } = this
    if (s === 'h') k.setTransform(m / 2, m / 4, -m / 2, m / 4, ...this.bod(a, b, z))
    else if (s === 'l') k.setTransform(m / 2, m / 4, 0, m / 2, ...this.bod(a, b, z))
    else k.setTransform(m / 2, -m / 4, 0, m / 2, ...this.bod(a, b, z))
  }
  /** Rovná sústava obrazovky, jednotka je šírka políčka. */
  private rovno(a: number, b: number, z: number) {
    this.k.setTransform(this.m, 0, 0, this.m, ...this.bod(a, b, z))
  }
  private f(hex: string, s: Strana = 'l'): string {
    return odtien(hex, (this.noc ? NOC : DEN)[s])
  }
  private obd(farba: string, x: number, y: number, w: number, h: number) {
    this.k.fillStyle = farba
    this.k.fillRect(x, y, w, h)
  }
  private mnoho(farba: string | CanvasGradient, body: readonly (readonly [number, number, number])[]) {
    const { k } = this
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.beginPath()
    for (const [a, b, z] of body) k.lineTo(...this.bod(a, b, z))
    k.closePath()
    k.fillStyle = farba
    k.fill()
  }
  /** Kváder z troch viditeľných stien. */
  private kvader(hex: string, a0: number, a1: number, b0: number, b1: number, z0: number, z1: number, vrch = hex) {
    this.mnoho(this.f(hex, 'l'), [[a0, b1, z1], [a1, b1, z1], [a1, b1, z0], [a0, b1, z0]])
    this.mnoho(this.f(hex, 'p'), [[a1, b1, z1], [a1, b0, z1], [a1, b0, z0], [a1, b1, z0]])
    this.mnoho(this.f(vrch, 'h'), [[a0, b0, z1], [a1, b0, z1], [a1, b1, z1], [a0, b1, z1]])
  }

  private v(a: number, b: number): number {
    return a < 0 || b < 0 || a >= N || b >= N ? 0 : this.telesa[index(a, b)]!
  }
  private st(a: number, b: number): Stlpec {
    return a < 0 || b < 0 || a >= N || b >= N ? [] : this.stlpce[index(a, b)]!
  }

  // ─────────── celé ───────────

  /** Celý obraz, alebo len časť okolo padajúceho dielu: čo je za ním, jeho stĺpec a čo je pred ním. */
  kresli(o: Obraz, cast?: 'za' | 'stlpec' | 'pred') {
    const { k } = this
    this.o = o
    this.noc = o.noc
    this.stlpce = []
    this.telesa = []
    this.vysky = []
    for (let b = 0; b < N; b++) {
      for (let a = 0; a < N; a++) {
        const s = o.stavba[index(...zPohladu(a, b, o.r))]!
        const i = index(a, b)
        this.stlpce[i] = s
        this.vysky[i] = vyska(s)
        this.telesa[i] = vyska(s, s.length > 0 && popis(s.at(-1)!).vrch ? s.length - 1 : s.length)
      }
    }
    this.vrhace = []
    this.najdiSvetla()
    k.save()
    k.lineJoin = 'round'
    k.lineCap = 'round'
    if (!cast || cast === 'za') this.spodok()
    const c = o.kurzor && doPohladu(o.kurzor.x, o.kurzor.y, o.r)
    if (c && (!cast || cast === 'za')) this.znacka(c[0], c[1], 0, o.kurzor!.guma, 0.55)
    let kde = 'za'
    for (const [a, b] of PORADIE) {
      const pada = o.pohyb?.i === index(...zPohladu(a, b, o.r))
      if (pada) kde = 'stlpec'
      if (!cast || cast === kde) {
        if (this.st(a, b).length > 0) this.stlpec(a, b)
        if (c && c[0] === a && c[1] === b) this.znacka(a, b, this.v(a, b), o.kurzor!.guma, 1)
      }
      if (pada) kde = 'pred'
    }
    k.restore()
    k.setTransform(1, 0, 0, 1, 0, 0)
  }
  private spodok() {
    this.podlozka()
    for (const [a, b] of PORADIE) this.zem(a, b)
    this.tieneNaZemi()
    for (const [a, b] of PORADIE) this.kut(a, b, 0)
    if (this.noc) for (const [a, b] of PORADIE) if (this.v(a, b) === 0) this.osvetli('h', a, b, 0, 1, 1)
  }

  /** Diel sám o sebe, bez podložky; strecha dostane pod seba kúsok veže, aby bolo vidieť, kam patrí. */
  samostatny(d: Diel, sada: Sada) {
    this.o = { stavba: [], sada, noc: false, r: 0 }
    this.ukazka = true
    const prazdne = Array.from({ length: N * N }, () => 0)
    this.vysky = [...prazdne]
    this.telesa = prazdne
    this.stlpce = prazdne.map((_, i) => (i === 0 ? [d] : []))
    this.k.lineJoin = this.k.lineCap = 'round'
    if (popis(d).zem) this.zem(0, 0)
    else this.stlpec(0, 0)
    this.k.setTransform(1, 0, 0, 1, 0, 0)
  }

  private znacka(a: number, b: number, z: number, guma: boolean, sila: number) {
    const { k } = this
    this.rovina('h', a, b, z)
    k.globalAlpha = sila
    k.beginPath()
    k.roundRect(0.05, 0.05, 0.9, 0.9, 0.14)
    k.fillStyle = guma ? 'rgb(226 62 62 / 0.28)' : 'rgb(255 255 255 / 0.3)'
    k.fill()
    k.lineWidth = 0.075
    k.strokeStyle = guma ? '#e23e3e' : '#fff'
    k.stroke()
    k.lineWidth = 0.03
    k.strokeStyle = guma ? '#7d1414' : '#1f5fae'
    k.stroke()
    k.globalAlpha = 1
  }

  private podlozka() {
    const hrad = this.o.sada === 'hrad'
    const { k, m } = this
    // Mäkký tieň pod celou podložkou.
    const [sx, sy] = this.bod(N / 2, N / 2, -2.4)
    k.setTransform(m, 0, 0, m / 2, sx, sy)
    const g = k.createRadialGradient(0, 0, 1, 0, 0, 6.2)
    g.addColorStop(0, `rgb(20 24 50 / ${this.noc ? 0.55 : 0.34})`)
    g.addColorStop(1, 'rgb(20 24 50 / 0)')
    k.fillStyle = g
    k.fillRect(-7, -7, 14, 14)
    const e = 0.14
    const vrstvy = hrad ? [['#8cba55', 0.16], ['#a9784c', 0.5], ['#8d6443', 0.42], ['#7b6a5c', 0.34]] as const : [['#efe7d8', 0.14], ['#cfc5b4', 0.4], ['#b3a796', 0.5]] as const
    let z = 0
    for (const [f, h] of vrstvy) {
      this.mnoho(this.f(f, 'l'), [[-e, N + e, z], [N + e, N + e, z], [N + e, N + e, z - h], [-e, N + e, z - h]])
      this.mnoho(this.f(f, 'p'), [[N + e, N + e, z], [N + e, -e, z], [N + e, -e, z - h], [N + e, N + e, z - h]])
      z -= h
    }
    this.mnoho(this.f(hrad ? '#9ccb63' : '#e6ddcd', 'h'), [[-e, -e, 0], [N + e, -e, 0], [N + e, N + e, 0], [-e, N + e, 0]])
  }

  private zem(a: number, b: number) {
    const { k } = this
    const s = this.st(a, b)
    const hrad = this.o.sada === 'hrad'
    const [x, y] = zPohladu(a, b, this.o.r)
    this.rovina('h', a, b, 0)
    if (s[0] === 'priekopa') return this.voda(a, b)
    if (s[0] === 'cesta') return this.cesta(a, b)
    const q = zrno(x, y, 3)
    if (hrad) {
      this.obd(this.f((x + y) % 2 ? '#94c45c' : '#9ccc66', 'h'), 0, 0, 1.01, 1.01)
      if (s.length > 0) return
      // Steblá trávy a kvietky.
      k.lineWidth = 0.035
      k.strokeStyle = this.f('#75a842', 'h')
      for (let i = 0; i < 3; i++) {
        const [u, v] = [0.15 + zrno(x, y, i, 1) * 0.7, 0.15 + zrno(x, y, i, 2) * 0.7]
        k.beginPath()
        k.moveTo(u, v)
        k.lineTo(u - 0.1, v - 0.06)
        k.moveTo(u, v)
        k.lineTo(u - 0.05, v - 0.11)
        k.stroke()
      }
      if (q > 0.72) {
        k.fillStyle = this.f(q > 0.9 ? '#fff3b0' : q > 0.8 ? '#ffffff' : '#f7a8b8', 'h')
        for (let i = 0; i < 3; i++) {
          k.beginPath()
          k.arc(0.3 + zrno(x, y, i, 5) * 0.4, 0.3 + zrno(x, y, i, 6) * 0.4, 0.045, 0, 7)
          k.fill()
        }
      }
    } else {
      this.obd(this.f('#d6cbb9', 'h'), 0, 0, 1.01, 1.01)
      const t = ['#ebe3d4', '#e6dccb', '#efe8db']
      for (let i = 0; i < 4; i++) this.obd(this.f(t[Math.floor(zrno(x, y, i) * 3)]!, 'h'), (i % 2) * 0.5 + 0.012, (i >> 1) * 0.5 + 0.012, 0.476, 0.476)
    }
  }

  private voda(a: number, b: number) {
    const { k } = this
    const je = (x: number, y: number) => x < 0 || y < 0 || x >= N || y >= N || this.st(x, y)[0] === 'priekopa'
    const h = 0.34
    // Zadné brehy vidno, voda je o kúsok nižšie.
    k.save()
    k.beginPath()
    k.rect(-0.005, -0.005, 1.01, 1.01)
    k.clip()
    this.obd(this.f('#4bacc1', 'h'), 0, 0, 1.01, 1.01)
    k.lineWidth = 0.035
    k.strokeStyle = this.noc ? 'rgb(150 180 240 / 0.35)' : 'rgb(255 255 255 / 0.5)'
    for (let i = 0; i < 3; i++) {
      const [u, v] = [0.2 + zrno(a, b, i, 7) * 0.5, 0.2 + i * 0.27]
      k.beginPath()
      k.moveTo(u, v + 0.14)
      k.quadraticCurveTo(u + 0.05, v, u + 0.18, v - 0.08)
      k.stroke()
    }
    k.restore()
    if (!je(a, b - 1)) {
      this.mnoho(this.f('#a07a52', 'l'), [[a, b, 0], [a + 1, b, 0], [a + 1, b, -h], [a, b, -h]])
      this.mnoho(this.f('#8cba55', 'l'), [[a, b, 0], [a + 1, b, 0], [a + 1, b, -0.09], [a, b, -0.09]])
    }
    if (!je(a - 1, b)) {
      this.mnoho(this.f('#a07a52', 'p'), [[a, b, 0], [a, b + 1, 0], [a, b + 1, -h], [a, b, -h]])
      this.mnoho(this.f('#8cba55', 'p'), [[a, b, 0], [a, b + 1, 0], [a, b + 1, -0.09], [a, b, -0.09]])
    }
  }

  private cesta(a: number, b: number) {
    const je = (x: number, y: number) => x < 0 || y < 0 || x >= N || y >= N || this.st(x, y)[0] === 'cesta'
    const [l, p, h, d] = [je(a - 1, b), je(a + 1, b), je(a, b - 1), je(a, b + 1)]
    this.obd(this.f('#6d7178', 'h'), 0, 0, 1.01, 1.01)
    const ob = this.f('#f3ecdf', 'h')
    if (!l) this.obd(ob, 0, 0, 0.09, 1.01)
    if (!p) this.obd(ob, 0.91, 0, 0.1, 1.01)
    if (!h) this.obd(ob, 0, 0, 1.01, 0.09)
    if (!d) this.obd(ob, 0, 0.91, 1.01, 0.1)
    const c = this.f('#fdf6df', 'h')
    const vodorovne = (l || p) && !h && !d
    const zvislo = (h || d) && !l && !p
    if (vodorovne) for (const u of [0.08, 0.58]) this.obd(c, u, 0.47, 0.3, 0.055)
    if (zvislo) for (const u of [0.08, 0.58]) this.obd(c, 0.47, u, 0.055, 0.3)
  }

  // ─────────── tiene ───────────

  /** Čo vrhá tieň: body najvyššej časti stĺpca. */
  private vrhac(a: number, b: number): readonly (readonly [number, number, number])[] {
    return (this.vrhace[index(a, b)] ??= this.telesoTiena(a, b))
  }
  private telesoTiena(a: number, b: number): readonly (readonly [number, number, number])[] {
    const s = this.st(a, b)
    const h = this.v(a, b)
    const v = s.at(-1)
    const rohy = (o: number, z: number): [number, number, number][] => [[a + o, b + o, z], [a + 1 - o, b + o, z], [a + o, b + 1 - o, z], [a + 1 - o, b + 1 - o, z]]
    const body = h > 0 ? rohy(0, h) : []
    if (v === 'strecha') return [...rohy(0, h), [a + 0.5, b + 0.5, h + 1.6]]
    if (v === 'strom') return [...body, ...rohy(0.14, h + 0.8), ...rohy(0.26, h + 1.5)]
    if (v === 'terasa') return [...body, ...rohy(0.2, h + 0.8)]
    if (v === 'cimburie') return rohy(0, h + 0.3)
    return body
  }

  private cestaTiena(z: number, a0: number, a1: number, b0: number, b1: number, l: readonly [number, number], orez?: readonly [number, number]) {
    const { k } = this
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        if (a < 0 || b < 0 || a >= N || b >= N || this.vysky[index(a, b)]! <= z + 0.05) continue
        const body = this.vrhac(a, b)
        if (body.length === 0) continue
        const naZemi = this.v(a, b) > z
        const [sa, sb] = [SA * l[0], SB * l[1]]
        const p = naZemi ? obal([...tienNaZem(a, b, 0, 0, 0, 0), ...body.map(([x, y, h]) => [x + sa * Math.max(0, h - z), y + sb * Math.max(0, h - z)] as const)]) : obal(body.filter((q) => q[2] > z).map(([x, y, h]) => [x + sa * (h - z), y + sb * (h - z)] as const))
        if (orez && (p.every((q) => q[0] <= orez[0]) || p.every((q) => q[1] >= orez[1] + 1) || p.every((q) => q[1] <= orez[1]) || p.every((q) => q[0] >= orez[0] + 1))) continue
        p.forEach((q, i) => (i ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1])))
        k.closePath()
      }
    }
  }
  private get tma() {
    return this.noc ? 'rgb(6 8 40 / 0.1)' : 'rgb(44 34 84 / 0.105)'
  }
  private tieneNaZemi() {
    const { k } = this
    this.rovina('h', 0, 0, 0)
    k.save()
    k.beginPath()
    k.rect(-0.14, -0.14, N + 0.28, N + 0.28)
    k.clip()
    k.fillStyle = this.tma
    for (const l of LUCE) {
      k.beginPath()
      this.cestaTiena(0, 0, N - 1, 0, N - 1, l)
      k.fill()
    }
    k.restore()
  }
  /** Tieň vyšších susedov na streche stĺpca. */
  private tienNaVrchu(a: number, b: number, z: number) {
    const { k } = this
    this.rovina('h', 0, 0, z)
    k.save()
    k.beginPath()
    k.rect(a, b, 1, 1)
    k.clip()
    k.fillStyle = this.tma
    for (const l of LUCE) {
      k.beginPath()
      this.cestaTiena(z, a - 7, a, b, b + 4, l, [a, b])
      k.fill()
    }
    k.restore()
  }
  /** Tieň na ľavej (osvetlenej) stene od toho, čo stojí pred ňou vľavo. */
  private tienNaStene(a: number, b: number, z0: number, z1: number) {
    const { k } = this
    const B = b + 1
    this.rovina('l', a, b + 1, z1)
    k.save()
    k.beginPath()
    k.rect(0, 0, 1, z1 - z0)
    k.clip()
    k.fillStyle = this.tma
    for (const l of LUCE) {
      k.beginPath()
      for (let y = B; y <= Math.min(N - 1, B + 2); y++) {
        for (let x = Math.max(0, a - 6); x <= a; x++) {
          if (this.vysky[index(x, y)]! <= z0) continue
          const body = this.vrhac(x, y).map(([p, q, h]) => {
            const t = (q - B) / -(SB * l[1])
            return [p + SA * l[0] * t - a, z1 - (h - t)] as const
          })
          if (body.length === 0 || body.every((p) => p[1] > z1 - z0) || body.every((p) => p[0] <= 0)) continue
          obal([...body, ...body.map((p) => [p[0], 40] as const)]).forEach((q, i) => (i ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1])))
          k.closePath()
        }
      }
      k.fill()
    }
    k.restore()
  }
  /** Zatienenie v kútoch, kde na plochu dosadá vyššia stena. */
  private kut(a: number, b: number, z: number) {
    if (z === 0 && this.v(a, b) > 0) return
    const { k } = this
    const t = (x: number, y: number, x1: number, y1: number) => {
      const g = k.createLinearGradient(x, y, x1, y1)
      g.addColorStop(0, 'rgb(40 24 60 / 0.26)')
      g.addColorStop(1, 'rgb(40 24 60 / 0)')
      k.fillStyle = g
      k.fillRect(0, 0, 1, 1)
    }
    this.rovina('h', a, b, z)
    if (this.v(a - 1, b) > z) t(0, 0, 0.34, 0)
    if (this.v(a, b - 1) > z) t(0, 0, 0, 0.34)
    if (this.v(a + 1, b) > z) t(1, 0, 0.8, 0)
    if (this.v(a, b + 1) > z) t(0, 1, 0, 0.8)
  }

  // ─────────── svetlá ───────────

  private svieti(a: number, b: number, z: number, strana: number): boolean {
    const [x, y] = zPohladu(a, b, this.o.r)
    return zrno(x, y, z, strana) > 0.26
  }
  private najdiSvetla() {
    this.svetla = []
    if (!this.noc) return
    for (const [a, b] of PORADIE) {
      let z = 0
      for (const d of this.st(a, b)) {
        if (d === 'pochoden') this.svetla.push({ a: a + 0.5, b: b + 0.5, z: z + 1.05, r: 3, sila: 0.85, farba: '255,138,28' })
        if (d === 'lampa') this.svetla.push({ a: a + 0.5, b: b + 0.5, z: z + 1.75, r: 3.1, sila: 0.75, farba: '255,166,40' })
        if (d === 'terasa') this.svetla.push({ a: a + 0.5, b: b + 0.5, z: z + 0.6, r: 1.5, sila: 0.5, farba: '255,160,40' })
        if (d === 'okno' || d === 'biela' || d === 'tehla' || d === 'sklo' || d === 'obchod' || d === 'brana') {
          const [r, sila] = d === 'obchod' ? [2.1, 0.62] : d === 'brana' ? [1.8, 0.5] : [1.5, 0.3]
          const svetlo = { z: z + 0.45, r, sila, farba: d === 'obchod' ? '255,170,48' : '255,150,36' }
          if (this.v(a, b + 1) <= z && z - this.v(a, b + 1) < 1.2) this.svetla.push({ a: a + 0.5, b: b + 1.12, ...svetlo })
          if (this.v(a + 1, b) <= z && z - this.v(a + 1, b) < 1.2) this.svetla.push({ a: a + 1.12, b: b + 0.5, ...svetlo })
        }
        z += popis(d).v
      }
    }
  }
  private volno(s: Svetlo, a: number, b: number, z: number): boolean {
    for (let t = 0.1; t < 0.95; t += 0.12) {
      const [x, y] = [s.a + (a - s.a) * t, s.b + (b - s.b) * t]
      if (this.v(Math.floor(x), Math.floor(y)) > s.z + (z - s.z) * t + 0.04) return false
    }
    return true
  }
  /** Svetlá na obdĺžnikovej ploche: `w` × `h` v súradniciach roviny, `z` je jej horný okraj. */
  private osvetli(s: Strana, a: number, b: number, z: number, w: number, h: number, kolko = 1) {
    if (!this.noc) return
    const { k } = this
    // Veľa svetiel na jednom mieste nesmie farbu vypáliť do biela.
    let spolu = 0
    for (const q of this.svetla) {
      const d = s === 'h' ? (q.z - z) * 0.8 : s === 'l' ? q.b - b - 1 : q.a - a - 1
      if (d < 0.02 || d > q.r) continue
      const [u, v] = s === 'h' ? [q.a - a, q.b - b] : s === 'l' ? [q.a - a, z - q.z] : [b + 1 - q.b, z - q.z]
      const R = Math.sqrt(q.r * q.r - d * d)
      if (u < -R || v < -R || u > w + R || v > h + R) continue
      let vidno = 0
      for (const [p, t] of [[0.5, 0.5], [0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]] as const) {
        const [x, y] = [p * w, t * h]
        if (this.volno(q, ...((s === 'h' ? [a + x, b + y, z + 0.06] : s === 'l' ? [a + x, b + 1.06, z - y] : [a + 1.06, b + 1 - x, z - y]) as [number, number, number]))) vidno += 0.2
      }
      if (vidno === 0) continue
      this.rovina(s, s === 'p' ? a + 1 : a, s === 'h' ? b : b + 1, z)
      const sila = (q.sila * kolko * (1 - (d / q.r) * 0.75) * vidno) / (1 + spolu * 1.3)
      spolu += sila
      const g = k.createRadialGradient(u, v, 0, u, v, R)
      g.addColorStop(0, `rgba(${q.farba},${sila})`)
      g.addColorStop(0.3, `rgba(${q.farba},${sila * 0.48})`)
      g.addColorStop(0.65, `rgba(${q.farba},${sila * 0.13})`)
      g.addColorStop(1, `rgba(${q.farba},0)`)
      k.globalCompositeOperation = 'color-dodge'
      k.fillStyle = g
      k.fillRect(0, 0, w, h)
      k.globalCompositeOperation = 'source-over'
    }
  }
  private ziara(a: number, b: number, z: number, r: number, farba: string, sila: number) {
    if (!this.noc) return
    const { k } = this
    this.rovno(a, b, z)
    const g = k.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, `rgba(${farba},${sila})`)
    g.addColorStop(0.35, `rgba(${farba},${sila * 0.32})`)
    g.addColorStop(1, `rgba(${farba},0)`)
    k.globalCompositeOperation = 'lighter'
    k.fillStyle = g
    k.fillRect(-r, -r, r * 2, r * 2)
    k.globalCompositeOperation = 'source-over'
  }

  // ─────────── stĺpec ───────────

  private stlpec(a: number, b: number) {
    const s = this.st(a, b)
    const { k } = this
    const [x, y] = zPohladu(a, b, this.o.r)
    const p = this.o.pohyb?.i === index(x, y) ? this.o.pohyb : undefined
    let z = 0
    let posun = 0
    let hotovyVrch = false
    const predne: (() => void)[] = []
    const vrch = (zz: number, farba: string) => {
      if (hotovyVrch) return
      hotovyVrch = true
      this.rovina('h', a, b, zz)
      this.obd(this.f(farba, 'h'), -0.005, -0.005, 1.01, 1.01)
      this.dlazba(a, b, zz, farba)
    }
    for (let i = 0; i < s.length; i++) {
      const d = s[i]!
      if (p && i === p.kde) posun = p.nad
      const zz = z + posun
      const nad = s[i + 1]
      const posledny = !nad || popis(nad).vrch === true
      const okruhle = this.jeOkruhle(s, i)
      if (jeBlok(d)) {
        if (okruhle) this.valec(a, b, zz, d, z, posledny)
        else this.blok(a, b, zz, d, s, i, posledny ? vrch : undefined)
        if (posledny && !okruhle) this.naVrchu(a, b, zz + 1)
      } else if (d === 'cimburie') {
        if (okruhle) this.cimburieO(a, b, zz, posledny ? predne : undefined)
        else this.cimburieH(a, b, zz, z, posledny ? predne : undefined)
      } else if (d === 'zelen') this.zelen(a, b, zz, z, posledny, nad === undefined)
      else if (d === 'strecha') {
        if (okruhle) this.kuzel(a, b, zz, s[i - 1] === 'cimburie')
        else this.strecha(a, b, zz, z, s[i - 1] === 'cimburie')
      } else if (d === 'most') this.most(a, b, zz)
      else if (d === 'strom') this.strom(a, b, zz, z)
      else if (d === 'pochoden') this.pochoden(a, b, zz)
      else if (d === 'terasa') this.terasa(a, b, zz)
      else if (d === 'panely') this.panely(a, b, zz)
      else if (d === 'lampa') this.lampa(a, b, zz)
      z += popis(d).v
    }
    for (const f of predne) f()
    if (p && p.prach > 0 && p.prach < 1) {
      const zz = vyska(s, p.kde)
      for (let i = 0; i < 12; i++) {
        const u = (i / 12) * Math.PI * 2
        const r = 0.5 + p.prach * 0.45
        this.rovno(a + 0.5 + Math.cos(u) * r, b + 0.5 + Math.sin(u) * r, zz + p.prach * 0.22)
        k.beginPath()
        k.arc(0, 0, (0.05 + 0.09 * zrno(i, a)) * (1 - p.prach * 0.4), 0, 7)
        k.fillStyle = this.noc ? `rgb(150 155 200 / ${0.5 * (1 - p.prach)})` : `rgb(255 248 232 / ${0.85 * (1 - p.prach)})`
        k.fill()
      }
    }
  }
  private naVrchu(a: number, b: number, z: number) {
    this.tienNaVrchu(a, b, z)
    this.kut(a, b, z)
    this.osvetli('h', a, b, z, 1, 1)
  }

  private jeOkruhle(s: Stlpec, i: number): boolean {
    for (let j = i; j >= 0; j--) {
      const d = s[j]!
      if (d === 'vezaO') return true
      if (d !== 'okno' && d !== 'cimburie' && d !== 'strecha') return false
    }
    return false
  }
  /** Okno a brána preberú kameň toho, na čom stoja. */
  private omietka(s: Stlpec, i: number): boolean {
    for (let j = i; j >= 0; j--) {
      if (s[j] === 'vezaH') return true
      if (s[j] === 'mur') return false
    }
    return s[i + 1] === 'vezaH'
  }

  private dlazba(a: number, b: number, z: number, farba: string) {
    if (this.o.sada === 'hrad') {
      for (let i = 0; i < 4; i++) {
        this.k.fillStyle = `rgb(${zrno(a, b, i, z) > 0.5 ? '255 255 255' : '90 60 40'} / 0.08)`
        this.k.fillRect((i % 2) * 0.5 + 0.02, (i >> 1) * 0.5 + 0.02, 0.46, 0.46)
      }
      return
    }
    // Mestská strecha má nízku atiku.
    const o = this.f(farba === '#c9694c' ? '#e8dccb' : '#fbf7ee', 'h')
    const nizsi = (x: number, y: number) => this.v(x, y) < z
    if (nizsi(a - 1, b)) this.obd(o, 0, 0, 0.09, 1)
    if (nizsi(a + 1, b)) this.obd(o, 0.91, 0, 0.1, 1)
    if (nizsi(a, b - 1)) this.obd(o, 0, 0, 1, 0.09)
    if (nizsi(a, b + 1)) this.obd(o, 0, 0.91, 1, 0.1)
  }

  private blok(a: number, b: number, z: number, d: Diel, s: Stlpec, i: number, vrch: ((z: number, f: string) => void) | undefined) {
    const MAT: Partial<Record<Diel, string>> = { sklo: '#e4e8ea', biela: '#ece4d6', tehla: '#dccdbb', obchod: '#e9dfcd' }
    const om = this.omietka(s, i)
    for (const strana of ['l', 'p'] as const) {
      const [na, nb] = strana === 'l' ? [a, b + 1] : [a + 1, b]
      const sused = this.v(na, nb)
      const plny = sused >= z + 1 && !this.jeOkruhle(this.st(na, nb), Math.max(0, this.st(na, nb).length - 1))
      if (plny) continue
      this.rovina(strana, strana === 'p' ? a + 1 : a, b + 1, z + 1)
      const U = strana === 'l' ? a : 100 - b
      if (d === 'sklo') this.sklo(strana, a, b, z)
      else if (d === 'biela') this.biela(strana, a, b, z, sused)
      else if (d === 'tehla') this.tehla(strana, U, a, b, z)
      else if (d === 'obchod') this.obchod(strana, a, b, z)
      else {
        if (om) this.omietnuta(strana, a, b, z)
        else this.kamen(strana, U, z)
        if (d === 'okno') this.oknoHradu(strana, a, b, z)
        if (d === 'brana') this.brana(strana)
      }
      if (strana === 'l') this.tienNaStene(a, b, z, z + 1)
      // Pri zemi a pri nižšej streche je stena tmavšia.
      if (sused >= z - 0.01 && sused < z + 0.9) {
        this.rovina(strana, strana === 'p' ? a + 1 : a, b + 1, z + 1)
        const dole = 1 - (sused - z)
        const g = this.k.createLinearGradient(0, dole, 0, dole - 0.4)
        g.addColorStop(0, 'rgb(40 20 50 / 0.22)')
        g.addColorStop(1, 'rgb(40 20 50 / 0)')
        this.k.fillStyle = g
        this.k.fillRect(0, 0, 1, dole)
      }
      // Svietiace sklo by ďalšie svetlo vypálilo do biela.
      this.osvetli(strana, a, b, z + 1, 1, 1, d === 'sklo' ? 0.45 : 1)
      if (d === 'obchod') this.markiza(strana, a, b, z)
      if (d === 'biela') this.balkon(strana, a, b, z, sused)
    }
    vrch?.(z + 1, MAT[d] ?? (om ? '#e8dac0' : '#d9c6a2'))
  }

  private kamen(s: Strana, U: number, z: number) {
    this.obd(this.f('#b59f7c', s), -0.006, -0.006, 1.012, 1.012)
    const t = ['#dcc9a5', '#d3bf9a', '#e3d2b1', '#cdb893', '#d9c5a3'].map((f) => this.f(f, s))
    for (let j = 0; j < 4; j++) {
      const r = z * 4 - j
      const o = ((r % 2) + 2) % 2 ? 0.25 : 0
      for (let i = -1; i < 2; i++) {
        const u0 = Math.max(-0.006, i * 0.5 + o + 0.014)
        const u1 = Math.min(1.006, (i + 1) * 0.5 + o - 0.014)
        if (u1 - u0 < 0.03) continue
        this.obd(t[Math.floor(zrno(Math.round((U + i * 0.5 + o) * 4), r, s === 'l' ? 1 : 2) * 5)]!, u0, j * 0.25 + 0.014, u1 - u0, 0.222)
        this.obd(`rgb(255 250 235 / ${this.noc ? 0.05 : 0.22})`, u0, j * 0.25 + 0.014, u1 - u0, 0.025)
      }
    }
  }
  private omietnuta(s: Strana, a: number, b: number, z: number) {
    this.obd(this.f('#f3e7cf', s), -0.006, -0.006, 1.012, 1.012)
    // Nárožia len tam, kde veža naozaj končí.
    const roh = (x: number, y: number) => this.v(x, y) >= z + 1
    const [vl, vp] = s === 'l' ? [roh(a - 1, b), roh(a + 1, b)] : [roh(a, b + 1), roh(a, b - 1)]
    for (let j = 0; j < 4; j++) {
      const w = j % 2 ? 0.17 : 0.11
      const c = this.f(j % 2 ? '#c9b28a' : '#d3be98', s)
      if (!vl) this.obd(c, -0.006, j * 0.25, w, 0.235)
      if (!vp) this.obd(c, 1.006 - w, j * 0.25, w, 0.235)
    }
  }

  private tvarOkna(x: number, y: number, w: number, h: number) {
    const { k } = this
    k.beginPath()
    k.moveTo(x, y + h)
    k.lineTo(x, y + w * 0.6)
    k.quadraticCurveTo(x, y + w * 0.12, x + w / 2, y)
    k.quadraticCurveTo(x + w, y + w * 0.12, x + w, y + w * 0.6)
    k.lineTo(x + w, y + h)
    k.closePath()
  }
  private sklenka(s: Strana, lit: boolean, x: number, y: number, h: number) {
    const { k } = this
    const g = k.createLinearGradient(x, y, x, y + h)
    if (this.noc && lit) {
      g.addColorStop(0, '#fff0b6')
      g.addColorStop(0.55, SVIETI)
      g.addColorStop(1, '#f39a3c')
    } else {
      g.addColorStop(0, this.f('#5f93b5', s))
      g.addColorStop(1, this.f('#2f5878', s))
    }
    return g
  }
  private oknoHradu(s: Strana, a: number, b: number, z: number) {
    const { k } = this
    const lit = this.svieti(a, b, z, 1) || z < 1.5
    this.tvarOkna(0.28, 0.14, 0.44, 0.7)
    k.fillStyle = this.f('#f0e2c4', s)
    k.fill()
    this.tvarOkna(0.335, 0.215, 0.33, 0.57)
    k.fillStyle = this.sklenka(s, lit, 0, 0.2, 0.6)
    k.fill()
    k.strokeStyle = this.noc && lit ? '#8a4a1a' : this.f('#5b3d26', s)
    k.lineWidth = 0.03
    k.beginPath()
    k.moveTo(0.5, 0.22)
    k.lineTo(0.5, 0.785)
    k.moveTo(0.335, 0.5)
    k.lineTo(0.665, 0.5)
    k.stroke()
    this.obd(this.f('#f7ecd2', s), 0.24, 0.8, 0.52, 0.07)
    if (this.noc && lit) this.zvecera(0.5, 0.5, 0.62, 0.34)
  }
  /** Mäkká žiara okolo svietiaceho okna v rovine steny. */
  private zvecera(u: number, v: number, r: number, sila: number) {
    const { k } = this
    const g = k.createRadialGradient(u, v, 0.05, u, v, r)
    g.addColorStop(0, `rgb(255 176 80 / ${sila})`)
    g.addColorStop(1, 'rgb(255 176 80 / 0)')
    k.globalCompositeOperation = 'lighter'
    k.fillStyle = g
    k.fillRect(0, 0, 1, 1)
    k.globalCompositeOperation = 'source-over'
  }
  private brana(s: Strana) {
    const { k } = this
    const obluk = (o: number) => {
      k.beginPath()
      k.moveTo(0.16 + o, 1.006)
      k.lineTo(0.16 + o, 0.5)
      k.bezierCurveTo(0.16 + o, 0.02 + o * 1.3, 0.84 - o, 0.02 + o * 1.3, 0.84 - o, 0.5)
      k.lineTo(0.84 - o, 1.006)
      k.closePath()
    }
    obluk(0)
    k.fillStyle = this.f('#f0e2c4', s)
    k.fill()
    obluk(0.075)
    k.fillStyle = this.f('#8a5a33', s)
    k.fill()
    k.save()
    k.clip()
    for (let i = 0; i < 5; i++) this.obd(this.f(i % 2 ? '#7a4d2a' : '#96653a', s), 0.24 + i * 0.105, 0.1, 0.095, 1)
    for (const y of [0.5, 0.78]) this.obd(this.f('#3e3530', s), 0.2, y, 0.6, 0.055)
    this.obd(this.f('#3a2413', s), 0.49, 0.1, 0.025, 1)
    k.restore()
    k.fillStyle = this.f('#f0c65a', s)
    for (const u of [0.43, 0.57]) {
      k.beginPath()
      k.arc(u, 0.66, 0.035, 0, 7)
      k.fill()
    }
  }

  // ─────────── okrúhla veža ───────────

  private elipsa(r: number): readonly [number, number] {
    return [r * 0.7071, r * 0.3536]
  }
  private valecF(hex: string, rx: number): CanvasGradient {
    const g = this.k.createLinearGradient(-rx, 0, rx, 0)
    const f = (x: number): readonly [number, number, number] => (this.noc ? [0.37 * x, 0.41 * x, 0.66 * x] : [x, 0.97 * x, (x > 0.8 ? 0.91 : 1.02) * x])
    for (const [p, x] of [[0, 0.88], [0.28, 1.04], [0.58, 0.88], [0.85, 0.66], [1, 0.6]] as const) g.addColorStop(p, odtien(hex, f(x)))
    return g
  }
  private valec(a: number, b: number, z: number, d: Diel, z0: number, vrch: boolean) {
    const { k } = this
    const [rx, ry] = this.elipsa(0.62)
    this.rovno(a + 0.5, b + 0.5, z)
    const telo = () => {
      k.beginPath()
      k.ellipse(0, 0, rx, ry, 0, 0, Math.PI)
      k.lineTo(-rx, -0.505)
      k.ellipse(0, -0.505, rx, ry, 0, Math.PI, 0, true)
      k.closePath()
    }
    telo()
    k.fillStyle = this.valecF('#dfccaa', rx)
    k.fill()
    // Rady kameňov po obluku.
    k.strokeStyle = this.noc ? 'rgb(8 8 36 / 0.45)' : 'rgb(118 88 54 / 0.42)'
    k.lineWidth = 0.014
    for (let j = 0; j < 4; j++) {
      const y = -j * 0.125
      k.beginPath()
      k.ellipse(0, y, rx, ry, 0, 0.02, Math.PI - 0.02)
      for (let i = 0; i < 7; i++) {
        const u = ((i + (j % 2) * 0.5) / 7) * Math.PI + 0.1
        if (u > Math.PI) continue
        const [x, yy] = [Math.cos(u) * rx, y + Math.sin(u) * ry]
        k.moveTo(x, yy)
        k.lineTo(x, yy - 0.125)
      }
      k.stroke()
    }
    if (d === 'okno' || Math.round(z0) % 3 === 1) {
      const lit = this.svieti(a, b, z0, 3) || d === 'okno'
      const uzke = d !== 'okno'
      for (const u of d === 'okno' ? [2.15, 0.95] : [1.75]) {
        const sirka = (uzke ? 0.07 : 0.19) * Math.sin(u) ** 0.5
        const [x, y] = [Math.cos(u) * rx, Math.sin(u) * ry]
        const sklon = Math.cos(u) * 0.42
        k.save()
        k.transform(1, -sklon, 0, 1, x, y)
        this.tvarOkna(-sirka / 2 - 0.022, -0.43, sirka + 0.044, 0.35)
        k.fillStyle = this.f('#f0e2c4', u > 1.57 ? 'l' : 'p')
        k.fill()
        this.tvarOkna(-sirka / 2, -0.4, sirka, 0.3)
        k.fillStyle = this.sklenka(u > 1.57 ? 'l' : 'p', lit, 0, -0.4, 0.3)
        k.fill()
        k.restore()
        if (this.noc && lit) this.ziaraNa(x, y - 0.25, uzke ? 0.22 : 0.34, 0.4)
      }
    }
    this.svetloNaTele(telo, a, b, z + 0.5)
    if (!vrch) return
    k.beginPath()
    k.ellipse(0, -0.5, rx, ry, 0, 0, 7)
    k.fillStyle = this.f('#d9c6a2', 'h')
    k.fill()
  }
  private ziaraNa(x: number, y: number, r: number, sila: number) {
    const { k } = this
    const g = k.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgb(255 180 86 / ${sila})`)
    g.addColorStop(1, 'rgb(255 180 86 / 0)')
    k.globalCompositeOperation = 'lighter'
    k.fillStyle = g
    k.fillRect(x - r, y - r, r * 2, r * 2)
    k.globalCompositeOperation = 'source-over'
  }
  /** Svetlo fakieľ na oblom tvare: len z tej strany, ktorú vidno. Plátno je v rovnej sústave stredu stĺpca. */
  private svetloNaTele(tvar: () => void, a: number, b: number, z: number) {
    if (!this.noc) return
    const { k } = this
    for (const q of this.svetla) {
      const [da, db] = [q.a - a - 0.5, q.b - b - 0.5]
      const d = Math.hypot(da, db, (q.z - z) * 0.8)
      if (d > q.r || d < 0.3 || (da < 0.2 && db < 0.2) || !this.volno({ ...q }, a + 0.5 + (da / d) * 0.72, b + 0.5 + (db / d) * 0.72, z)) continue
      const sila = q.sila * (1 - d / q.r) * 1.1
      const x = Math.max(-0.42, Math.min(0.42, (da - db) / 2))
      const y = -(q.z - z) * 0.5 - 0.2
      const g = k.createRadialGradient(x, y, 0, x, y, 0.75)
      g.addColorStop(0, `rgba(${q.farba},${sila})`)
      g.addColorStop(1, `rgba(${q.farba},0)`)
      k.globalCompositeOperation = 'lighter'
      tvar()
      k.fillStyle = g
      k.fill()
      k.globalCompositeOperation = 'source-over'
    }
  }

  private cimburieO(a: number, b: number, z: number, predne: (() => void)[] | undefined) {
    const { k } = this
    const [rx, ry] = this.elipsa(0.7)
    const [ix, iy] = this.elipsa(0.52)
    const zub = (u0: number, u1: number, predny: boolean) => {
      this.rovno(a + 0.5, b + 0.5, z)
      const [Rx, Ry] = predny ? [rx, ry] : [ix, iy]
      const h = 0.3
      const str = (u0 + u1) / 2
      k.beginPath()
      k.ellipse(0, -0.125, Rx, Ry, 0, u0, u1)
      k.ellipse(0, -0.125 - h / 1.6, Rx, Ry, 0, u1, u0, true)
      k.closePath()
      const f = predny ? 1.0 - 0.38 * ((Math.cos(str) + 1) / 2) : 0.72 + 0.25 * ((Math.cos(str) + 1) / 2)
      k.fillStyle = odtien('#dfccaa', this.noc ? [0.37 * f, 0.41 * f, 0.66 * f] : [f, 0.97 * f, 0.94 * f])
      k.fill()
      k.beginPath()
      k.ellipse(0, -0.125 - h / 1.6, rx, ry, 0, u0, u1)
      k.ellipse(0, -0.125 - h / 1.6, ix, iy, 0, u1, u0, true)
      k.closePath()
      k.fillStyle = this.f('#ead9b8', 'h')
      k.fill()
    }
    this.rovno(a + 0.5, b + 0.5, z)
    const telo = () => {
      k.beginPath()
      k.ellipse(0, 0, rx * 0.94, ry * 0.94, 0, 0, Math.PI)
      k.lineTo(-rx, -0.13)
      k.ellipse(0, -0.13, rx, ry, 0, Math.PI, 0, true)
      k.closePath()
    }
    telo()
    k.fillStyle = this.valecF('#d2bd97', rx)
    k.fill()
    this.svetloNaTele(telo, a, b, z + 0.2)
    k.beginPath()
    k.ellipse(0, -0.125, rx, ry, 0, 0, 7)
    k.fillStyle = this.f('#ccb78f', 'h')
    k.fill()
    if (!predne) return
    const M = 10
    const uhly = Array.from({ length: M }, (_, i) => (i / M) * Math.PI * 2 + 0.06)
    const su = (Math.PI * 2) / M
    for (const u of uhly) if (Math.sin(u + su * 0.3) < 0) zub(u, u + su * 0.58, false)
    predne.push(() => {
      for (const u of uhly) if (Math.sin(u + su * 0.3) >= 0) zub(u, u + su * 0.58, true)
    })
  }

  private cimburieH(a: number, b: number, z: number, z0: number, predne: (() => void)[] | undefined) {
    const F = '#d8c49d'
    const p = 0.06
    const rovnake = (x: number, y: number) => {
      const s = this.st(x, y)
      const i = s.indexOf('cimburie')
      return i >= 0 && !this.jeOkruhle(s, i) && vyska(s, i) === z0
    }
    const [zl, zp, zh, zd] = [rovnake(a - 1, b), rovnake(a + 1, b), rovnake(a, b - 1), rovnake(a, b + 1)]
    this.kvader(F, a - (zl ? 0 : p), a + 1 + (zp ? 0.004 : p), b - (zh ? 0 : p), b + 1 + (zd ? 0.004 : p), z, z + 0.25)
    this.naVrchu(a, b, z + 0.25)
    if (!predne) return
    const Z = z + 0.25
    const zub = (a0: number, a1: number, b0: number, b1: number) => this.kvader('#e4d2ae', a0, a1, b0, b1, Z, Z + 0.42, '#eedfc0')
    if (!zh && this.v(a, b - 1) < Z + 0.3) for (const u of [0.12, 0.62]) zub(a + u, a + u + 0.28, b - p, b + 0.12)
    if (!zl && this.v(a - 1, b) < Z + 0.3) for (const u of [0.12, 0.62]) zub(a - p, a + 0.12, b + u, b + u + 0.28)
    predne.push(() => {
      if (!zd && this.v(a, b + 1) < Z + 0.3) for (const u of [0.12, 0.62]) zub(a + u, a + u + 0.28, b + 0.88, b + 1 + p)
      if (!zp && this.v(a + 1, b) < Z + 0.3) for (const u of [0.62, 0.12]) zub(a + 0.88, a + 1 + p, b + u, b + u + 0.28)
    })
  }

  // ─────────── strechy ───────────

  private vlajka(a: number, b: number, z: number) {
    const { k } = this
    this.rovno(a, b, z)
    k.strokeStyle = this.f('#6b4a2b', 'l')
    k.lineWidth = 0.03
    k.beginPath()
    k.moveTo(0, 0.04)
    k.lineTo(0, -0.42)
    k.stroke()
    k.beginPath()
    k.moveTo(0.012, -0.42)
    k.bezierCurveTo(0.12, -0.49, 0.18, -0.35, 0.36, -0.37)
    k.bezierCurveTo(0.27, -0.31, 0.25, -0.28, 0.34, -0.2)
    k.bezierCurveTo(0.2, -0.19, 0.12, -0.27, 0.012, -0.21)
    k.closePath()
    k.fillStyle = this.noc ? '#a8833f' : '#ffc842'
    k.fill()
    k.fillStyle = this.noc ? '#d9b25f' : '#fff0ae'
    k.beginPath()
    k.arc(0, -0.43, 0.028, 0, 7)
    k.fill()
  }
  private kuzel(a: number, b: number, z: number, vnutri: boolean) {
    const { k } = this
    const [rx, ry] = this.elipsa(vnutri ? 0.5 : 0.78)
    const h = vnutri ? 0.82 : 0.9
    this.rovno(a + 0.5, b + 0.5, z)
    const telo = () => {
      k.beginPath()
      k.moveTo(0, -h)
      k.quadraticCurveTo(-rx * 0.42, -h * 0.42, -rx, 0)
      k.ellipse(0, 0, rx, ry, 0, Math.PI, 0, true)
      k.quadraticCurveTo(rx * 0.42, -h * 0.42, 0, -h)
      k.closePath()
    }
    telo()
    k.fillStyle = this.valecF('#d2573f', rx)
    k.fill()
    k.save()
    k.clip()
    k.lineWidth = 0.014
    for (let i = 1; i < 8; i++) {
      const t = i / 8
      const r = (1 - t) ** 1.35
      k.strokeStyle = this.noc ? 'rgb(0 0 20 / 0.35)' : 'rgb(110 24 18 / 0.32)'
      k.beginPath()
      k.ellipse(0, -h * t, rx * r, ry * r, 0, 0, Math.PI)
      k.stroke()
    }
    k.restore()
    this.svetloNaTele(telo, a, b, z + 0.6)
    this.vlajka(a + 0.5, b + 0.5, z + h * 2)
  }
  private strecha(a: number, b: number, z: number, z0: number, vnutri: boolean) {
    const { k } = this
    const je = (x: number, y: number) => {
      const s = this.st(x, y)
      const i = s.indexOf('strecha')
      return !vnutri && i >= 0 && vyska(s, i) === z0 && !this.jeOkruhle(s, i) && s[i - 1] !== 'cimburie'
    }
    const e = vnutri ? -0.14 : 0.1
    const [l, p, h, d] = [je(a - 1, b), je(a + 1, b), je(a, b - 1), je(a, b + 1)]
    const H = z + (vnutri ? 1.45 : 1.3)
    const [a0, a1, b0, b1] = [a - (l ? 0 : e), a + 1 + (p ? 0 : e), b - (h ? 0 : e), b + 1 + (d ? 0 : e)]
    const [ca, cb] = [a + 0.5, b + 0.5]
    const F = '#cf5a41'
    const skridle = (od: readonly [number, number, number], po: readonly [number, number, number], hl: readonly [number, number, number], hr: readonly [number, number, number]) => {
      k.strokeStyle = this.noc ? 'rgb(0 0 20 / 0.3)' : 'rgb(110 24 18 / 0.26)'
      k.lineWidth = Math.max(0.6, this.m * 0.013)
      k.beginPath()
      for (let i = 1; i < 7; i++) {
        const t = i / 7
        const m = (x: readonly [number, number, number], y: readonly [number, number, number]) => this.bod(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t)
        k.moveTo(...m(od, hl))
        k.lineTo(...m(po, hr))
      }
      k.stroke()
    }
    if (!d || l || p) {
      const [A, B, C, D] = [[a0, b1, z], [a1, b1, z], [p ? a1 : ca, cb, H], [l ? a0 : ca, cb, H]] as const
      this.mnoho(this.f(F, 'l'), [A, B, C, D])
      skridle(A, B, D, C)
    }
    if (!p || h || d) {
      const [A, B, C, D] = [[a1, b1, z], [a1, b0, z], [ca, h ? b0 : cb, H], [ca, d ? b1 : cb, H]] as const
      this.mnoho(this.f(F, 'p'), [A, B, C, D])
      skridle(A, B, D, C)
    }
    if (!l && !p && !h && !d) this.vlajka(ca, cb, H)
  }

  // ─────────── mesto ───────────

  private sklo(s: Strana, a: number, b: number, z: number) {
    const { k } = this
    this.obd(this.f('#eef3f5', s), -0.006, -0.006, 1.012, 1.012)
    const [x, y] = zPohladu(a, b, this.o.r)
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const q = zrno(x, y, z, i + j * 3, s === 'l' ? 1 : 2)
        const [u, v] = [0.02 + i * 0.327, 0.055 + j * 0.47]
        const lit = this.noc && q > 0.42
        const g = k.createLinearGradient(u, v, u + 0.3, v + 0.43)
        if (lit) {
          const teple = q > 0.58
          g.addColorStop(0, teple ? '#ffe9ad' : '#dff0ff')
          g.addColorStop(1, teple ? '#f5a94c' : '#8fb7e0')
        } else {
          g.addColorStop(0, this.f(q > 0.5 ? '#bfe6ef' : '#a9d9e8', s))
          g.addColorStop(0.5, this.f('#6fb6d2', s))
          g.addColorStop(1, this.f(q > 0.5 ? '#4a93ba' : '#5aa3c4', s))
        }
        k.fillStyle = g
        k.fillRect(u, v, 0.306, 0.445)
      }
    }
    if (!this.noc) {
      // Šikmý odlesk oblohy ide cez celú výšku.
      k.fillStyle = `rgb(255 255 255 / ${s === 'l' ? 0.2 : 0.1})`
      k.beginPath()
      k.moveTo(0.1, 1)
      k.lineTo(0.5, 0)
      k.lineTo(0.72, 0)
      k.lineTo(0.32, 1)
      k.fill()
    }
  }
  private oknoDomu(s: Strana, lit: boolean, x: number, y: number, w: number, h: number, ram = '#ffffff') {
    this.obd(this.f(ram, s), x - 0.03, y - 0.03, w + 0.06, h + 0.06)
    this.k.fillStyle = this.sklenka(s, lit, x, y, h)
    this.k.fillRect(x, y, w, h)
    const c = this.noc && lit ? '#b06f2c' : this.f(ram, s)
    this.obd(c, x + w / 2 - 0.012, y, 0.024, h)
    this.obd(c, x, y + h * 0.36, w, 0.022)
  }
  private biela(s: Strana, a: number, b: number, z: number, sused: number) {
    const strana = s === 'l' ? 1 : 2
    this.obd(this.f('#fbf4e6', s), -0.006, -0.006, 1.012, 1.012)
    this.obd(this.f('#e7dac4', s), -0.006, 0.94, 1.012, 0.066)
    const lit = this.svieti(a, b, z, strana)
    if (!this.ukazka && z === 0 && s === 'l' && sused <= 0 && this.st(a - 1, b)[0] !== 'biela') {
      this.dvere(s, 0.1)
      this.oknoDomu(s, lit, 0.56, 0.22, 0.3, 0.42)
      return
    }
    if (this.maBalkon(s, a, b, z, sused)) this.oknoDomu(s, lit, 0.29, 0.14, 0.42, 0.72)
    else for (const u of [0.13, 0.58]) this.oknoDomu(s, u < 0.5 ? lit : this.svieti(a, b, z, strana + 4), u, 0.22, 0.29, 0.46)
    if (this.noc && lit) this.zvecera(0.5, 0.45, 0.7, 0.2)
  }
  private dvere(s: Strana, u: number, f = '#3f7f78') {
    this.obd(this.f('#ffffff', s), u - 0.03, 0.24, 0.34, 0.77)
    this.obd(this.f(f, s), u, 0.28, 0.28, 0.726)
    this.obd(this.noc ? SVIETI : this.f('#bfe0e6', s), u + 0.05, 0.34, 0.18, 0.18)
    this.obd(this.f('#f3c65b', s), u + 0.21, 0.66, 0.035, 0.06)
  }
  private maBalkon(s: Strana, a: number, b: number, z: number, sused: number): boolean {
    const [x, y] = zPohladu(a, b, this.o.r)
    return this.ukazka || (z >= 1 && sused < z && zrno(x, y, z, s === 'l' ? 11 : 12) > 0.35)
  }
  private balkon(s: Strana, a: number, b: number, z: number, sused: number) {
    if (!this.maBalkon(s, a, b, z, sused)) return
    const o = 0.26
    const d = s === 'l' ? ([a + 0.16, a + 0.84, b + 1, b + 1 + o] as const) : ([a + 1, a + 1 + o, b + 0.16, b + 0.84] as const)
    this.kvader('#efe5d3', ...d, z + 0.04, z + 0.13)
    // Zábradlie: sklenená výplň a drevené madlo.
    const sklo = this.noc ? 'rgb(120 150 210 / 0.28)' : 'rgb(190 232 240 / 0.62)'
    const [a0, a1, b0, b1] = d
    this.mnoho(sklo, [[a0, b1, z + 0.5], [a1, b1, z + 0.5], [a1, b1, z + 0.13], [a0, b1, z + 0.13]])
    this.mnoho(sklo, [[a1, b1, z + 0.5], [a1, b0, z + 0.5], [a1, b0, z + 0.13], [a1, b1, z + 0.13]])
    const { k } = this
    k.strokeStyle = this.f('#b57b47', 'l')
    k.lineWidth = Math.max(1, this.m * 0.028)
    k.beginPath()
    k.moveTo(...this.bod(a0, b1, z + 0.5))
    k.lineTo(...this.bod(a1, b1, z + 0.5))
    k.lineTo(...this.bod(a1, b0, z + 0.5))
    k.stroke()
  }
  private tehla(s: Strana, U: number, a: number, b: number, z: number) {
    this.obd(this.f('#d99a7c', s), -0.006, -0.006, 1.012, 1.012)
    const t = ['#bf5f45', '#b5563d', '#c86a4e', '#ad5039'].map((f) => this.f(f, s))
    for (let j = 0; j < 8; j++) {
      const o = j % 2 ? 0.125 : 0
      for (let i = -1; i < 4; i++) {
        const [u0, u1] = [Math.max(-0.006, i * 0.25 + o + 0.009), Math.min(1.006, (i + 1) * 0.25 + o - 0.009)]
        if (u1 - u0 > 0.02) this.obd(t[Math.floor(zrno(Math.round((U + i * 0.25 + o) * 8), j, z) * 4)]!, u0, j * 0.125 + 0.009, u1 - u0, 0.107)
      }
    }
    const strana = s === 'l' ? 1 : 2
    const lit = this.svieti(a, b, z, strana)
    if (z === 0 && s === 'l' && this.v(a, b + 1) === 0) {
      this.dvere(s, 0.1, '#2f5d73')
      this.oknoDomu(s, lit, 0.56, 0.24, 0.3, 0.42)
    } else for (const u of [0.14, 0.58]) {
      this.oknoDomu(s, u < 0.5 ? lit : this.svieti(a, b, z, strana + 4), u, 0.24, 0.28, 0.46)
      this.obd(this.f('#f2e6d2', s), u - 0.05, 0.72, 0.38, 0.06)
    }
    if (this.noc && lit) this.zvecera(0.4, 0.45, 0.7, 0.18)
  }
  private obchod(s: Strana, a: number, b: number, z: number) {
    const { k } = this
    this.obd(this.f('#f6ecd9', s), -0.006, -0.006, 1.012, 1.012)
    this.obd(this.f('#2f7c74', s), 0.06, 0.3, 0.88, 0.71)
    const g = k.createLinearGradient(0, 0.3, 0, 0.9)
    if (this.noc) {
      g.addColorStop(0, '#fff3c4')
      g.addColorStop(1, '#f7b155')
    } else {
      g.addColorStop(0, this.f('#fbe7b8', s))
      g.addColorStop(1, this.f('#e6b878', s))
    }
    k.fillStyle = g
    k.fillRect(0.1, 0.34, 0.5, 0.5)
    k.fillRect(0.66, 0.34, 0.22, 0.67)
    // Tovar vo výklade.
    const T = ['#d8574a', '#4d9bc0', '#f0b53f', '#6aa84f', '#a066b8']
    for (let i = 0; i < 4; i++) {
      const h = 0.1 + zrno(a, b, i, z) * 0.16
      this.obd(this.noc ? odtien(T[(i + a) % 5]!, [0.85, 0.7, 0.55]) : this.f(T[(i + a) % 5]!, s), 0.14 + i * 0.112, 0.84 - h, 0.08, h)
    }
  }
  private markiza(s: Strana, a: number, b: number, z: number) {
    const o = 0.34
    const [h0, h1] = [z + 0.86, z + 0.6]
    const P = 6
    for (let i = 0; i < P; i++) {
      const f = i % 2 ? '#fff8ea' : '#e2644f'
      const [u0, u1] = [0.03 + (i / P) * 0.94, 0.03 + ((i + 1) / P) * 0.94]
      const q = (u: number, von: number, zz: number): readonly [number, number, number] => (s === 'l' ? [a + u, b + 1 + von, zz] : [a + 1 + von, b + 1 - u, zz])
      this.mnoho(this.f(f, s === 'l' ? 'h' : 'l'), [q(u0, 0, h0), q(u1, 0, h0), q(u1, o, h1), q(u0, o, h1)])
      this.mnoho(this.f(f, s), [q(u0, o, h1), q(u1, o, h1), q(u1, o, h1 - 0.12), q(u0, o, h1 - 0.12)])
    }
    if (s === 'l') this.mnoho(this.f('#c04f3d', 'p'), [[a + 0.97, b + 1, h0], [a + 0.97, b + 1 + o, h1], [a + 0.97, b + 1 + o, h1 - 0.12], [a + 0.97, b + 1, h1 - 0.12]])
  }

  private zelen(a: number, b: number, z: number, z0: number, vidno: boolean, prazdna: boolean) {
    const { k } = this
    this.kvader('#f4ecdc', a, a + 1.004, b, b + 1.004, z, z + 0.25)
    this.osvetli('l', a, b, z + 0.25, 1, 0.25)
    this.osvetli('p', a, b, z + 0.25, 1, 0.25)
    if (!vidno) return
    const je = (x: number, y: number) => {
      const s = this.st(x, y)
      const i = s.indexOf('zelen')
      return i >= 0 && vyska(s, i) === z0
    }
    const o = 0.08
    const [l, p, h, d] = [je(a - 1, b) ? 0 : o, je(a + 1, b) ? 1.005 : 1 - o, je(a, b - 1) ? 0 : o, je(a, b + 1) ? 1.005 : 1 - o]
    this.rovina('h', a, b, z + 0.25)
    this.obd(this.f('#8fc45d', 'h'), l, h, p - l, d - h)
    this.naVrchu(a, b, z + 0.25)
    const [x, y] = zPohladu(a, b, this.o.r)
    for (let i = 0; i < (prazdna ? 5 : 3); i++) {
      const [u, v] = [0.2 + zrno(x, y, i, 21) * 0.6, 0.2 + zrno(x, y, i, 22) * 0.6]
      if (!prazdna && Math.hypot(u - 0.5, v - 0.5) < 0.2) continue
      this.rovno(a + u, b + v, z + 0.27)
      this.gula(0, -0.05, 0.075 + zrno(x, y, i) * 0.06, i % 2 ? '#5fa145' : '#76b64e')
      if (i % 2 === 0) {
        k.fillStyle = this.f(['#ffd35c', '#f58fa6', '#ffffff'][i % 3]!, 'h')
        for (const t of [-0.04, 0.02, 0.05]) {
          k.beginPath()
          k.arc(t, -0.09 + Math.abs(t), 0.016, 0, 7)
          k.fill()
        }
      }
    }
  }
  private terasa(a: number, b: number, z: number) {
    const { k } = this
    this.rovina('h', a, b, z)
    for (let i = 0; i < 7; i++) this.obd(this.f(i % 2 ? '#c98f5b' : '#d69f6a', 'h'), 0.06, 0.06 + i * 0.126, 0.88, 0.12)
    this.naVrchu(a, b, z)
    const c = this.noc ? 'rgb(190 170 190 / 0.8)' : '#fffaf0'
    const zabradlie = (body: readonly (readonly [number, number])[]) => {
      k.setTransform(1, 0, 0, 1, 0, 0)
      k.strokeStyle = c
      k.lineWidth = Math.max(1, this.m * 0.022)
      for (const h of [0.42, 0.24]) {
        k.beginPath()
        for (const [x, y] of body) k.lineTo(...this.bod(a + x, b + y, z + h))
        k.stroke()
      }
      for (const [x, y] of body) {
        k.beginPath()
        k.moveTo(...this.bod(a + x, b + y, z))
        k.lineTo(...this.bod(a + x, b + y, z + 0.42))
        k.stroke()
      }
    }
    zabradlie([[0.05, 0.95], [0.05, 0.5], [0.05, 0.05], [0.5, 0.05], [0.95, 0.05]])
    this.kvader('#f3e2c4', a + 0.18, a + 0.36, b + 0.5, b + 0.82, z, z + 0.16)
    this.kvader('#4c9aa0', a + 0.62, a + 0.84, b + 0.2, b + 0.5, z, z + 0.16)
    // Slnečník.
    this.rovno(a + 0.5, b + 0.5, z)
    k.strokeStyle = this.f('#8b5f38', 'l')
    k.lineWidth = 0.035
    k.beginPath()
    k.moveTo(0, 0)
    k.lineTo(0, -0.5)
    k.stroke()
    const [rx, ry] = this.elipsa(0.52)
    const F = ['#f2b53f', '#fff6df']
    for (let i = 0; i < 8; i++) {
      const [u0, u1] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2]
      k.beginPath()
      k.moveTo(0, -0.62)
      k.ellipse(0, -0.4, rx, ry, 0, u0, u1)
      k.closePath()
      const s = (u0 + u1) / 2
      k.fillStyle = this.f(F[i % 2]!, Math.sin(s) < 0 ? 'h' : Math.cos(s) > 0 ? 'p' : 'l')
      k.fill()
    }
    zabradlie([[0.05, 0.95], [0.5, 0.95], [0.95, 0.95], [0.95, 0.5], [0.95, 0.05]])
    if (this.noc) for (const [x, y] of [[0.05, 0.95], [0.5, 0.95], [0.95, 0.95], [0.95, 0.5], [0.95, 0.05]] as const) this.ziara(a + x, b + y, z + 0.44, 0.13, '255,205,120', 0.95)
  }
  private panely(a: number, b: number, z: number) {
    const { k } = this
    for (const o of [0.1, 0.52]) {
      const [b0, b1] = [b + o, b + o + 0.38]
      this.mnoho(this.noc ? 'rgb(4 6 24 / 0.5)' : 'rgb(50 40 80 / 0.28)', [[a + 0.16, b0, z], [a + 1, b0, z], [a + 1, b1, z], [a + 0.16, b1, z]])
      const p = (u: number, v: number): readonly [number, number, number] => [a + 0.08 + u * 0.84, b0 + v * (b1 - b0), z + 0.4 - v * 0.32]
      this.mnoho(this.f('#b9c2c9', 'p'), [p(1, 0), p(1, 1), [a + 0.92, b1, z], [a + 0.92, b0, z]])
      this.mnoho(this.f('#e6ebee', 'h'), [p(0, 0), p(1, 0), p(1, 1), p(0, 1)])
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          const [u0, u1, v0, v1] = [i / 4 + 0.018, (i + 1) / 4 - 0.018, j / 2 + 0.045, (j + 1) / 2 - 0.045]
          const g = k.createLinearGradient(...this.bod(...p(0, 0)), ...this.bod(...p(1, 1)))
          g.addColorStop(0, this.f('#5d8fd0', 'h'))
          g.addColorStop(1, this.f('#1f4684', 'h'))
          this.mnoho(g, [p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)])
        }
      }
    }
  }

  // ─────────── drobnosti ───────────

  private gula(x: number, y: number, r: number, hex: string) {
    const { k } = this
    const g = k.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.1, x, y, r * 1.05)
    g.addColorStop(0, odtien(hex, this.noc ? [0.56, 0.62, 0.86] : [1.3, 1.24, 1.1]))
    g.addColorStop(0.55, odtien(hex, this.noc ? [0.38, 0.43, 0.66] : [1, 1, 0.95]))
    g.addColorStop(1, odtien(hex, this.noc ? [0.21, 0.25, 0.45] : [0.62, 0.66, 0.78]))
    k.fillStyle = g
    k.beginPath()
    k.arc(x, y, r, 0, 7)
    k.fill()
  }
  private strom(a: number, b: number, z: number, z0: number) {
    const { k } = this
    const [x, y] = zPohladu(a, b, this.o.r)
    const q = zrno(x, y, 31)
    const m = (z0 > 0 ? 0.68 : 0.9) + q * 0.16
    if (z0 === 0) {
      this.rovina('h', a, b, z)
      const g = k.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.4)
      g.addColorStop(0, 'rgb(30 30 20 / 0.34)')
      g.addColorStop(1, 'rgb(30 30 20 / 0)')
      k.fillStyle = g
      k.fillRect(0, 0, 1, 1)
      if (this.o.sada === 'mesto') {
        this.obd(this.f('#f7f0e2', 'h'), 0.24, 0.24, 0.52, 0.52)
        this.obd(this.f('#7f9c4d', 'h'), 0.3, 0.3, 0.4, 0.4)
      }
    }
    this.rovno(a + 0.5, b + 0.5, z)
    k.scale(m, m)
    k.fillStyle = this.f('#8a5c38', 'l')
    k.beginPath()
    k.moveTo(-0.055, 0.02)
    k.lineTo(-0.03, -0.36)
    k.lineTo(0.03, -0.36)
    k.lineTo(0.06, 0.02)
    k.fill()
    k.fillStyle = this.f('#8a5c38', 'p')
    k.fillRect(0.008, -0.34, 0.034, 0.35)
    const svetla = (tvar: () => void) => {
      k.scale(1 / m, 1 / m)
      this.svetloNaTele(() => {
        k.save()
        k.scale(m, m)
        tvar()
        k.restore()
      }, a, b, z + 0.9)
    }
    if (this.o.sada === 'hrad' && q > 0.5) {
      // Smrek v troch poschodiach.
      const poschodie = (y0: number, r: number, h: number) => {
        k.beginPath()
        k.moveTo(0, y0 - h)
        k.quadraticCurveTo(-r * 0.4, y0 - h * 0.3, -r, y0)
        k.ellipse(0, y0, r, r * 0.42, 0, Math.PI, 0, true)
        k.quadraticCurveTo(r * 0.4, y0 - h * 0.3, 0, y0 - h)
        k.closePath()
      }
      const P = [[-0.16, 0.34, 0.46], [-0.4, 0.27, 0.42], [-0.64, 0.19, 0.38]] as const
      for (const [y0, r, h] of P) {
        poschodie(y0, r, h)
        k.fillStyle = this.valecF('#4f9352', r)
        k.fill()
      }
      svetla(() => poschodie(-0.16, 0.34, 0.86))
      return
    }
    const L = q > 0.25 ? '#6fae48' : '#8cb944'
    for (const [gx, gy, r] of [[0.15, -0.46, 0.21], [-0.16, -0.48, 0.22], [0.02, -0.68, 0.24], [0, -0.48, 0.23], [-0.06, -0.6, 0.17]] as const) this.gula(gx, gy, r, L)
    svetla(() => {
      k.beginPath()
      k.ellipse(0, -0.56, 0.33, 0.33, 0, 0, 7)
    })
  }
  private pochoden(a: number, b: number, z: number) {
    const { k } = this
    this.kvader('#b9a27c', a + 0.38, a + 0.62, b + 0.38, b + 0.62, z, z + 0.12)
    this.rovno(a + 0.5, b + 0.5, z)
    k.fillStyle = this.f('#7a4d2a', 'l')
    k.fillRect(-0.03, -0.42, 0.06, 0.39)
    k.fillStyle = this.f('#7a4d2a', 'p')
    k.fillRect(0.004, -0.42, 0.026, 0.39)
    k.fillStyle = this.f('#4b4340', 'l')
    k.beginPath()
    k.moveTo(-0.085, -0.5)
    k.lineTo(0.085, -0.5)
    k.lineTo(0.045, -0.39)
    k.lineTo(-0.045, -0.39)
    k.fill()
    this.ziara(a + 0.5, b + 0.5, z + 1.2, 0.95, '255,140,50', 0.85)
    this.rovno(a + 0.5, b + 0.5, z)
    const plamen = (s: number, f: string) => {
      k.beginPath()
      k.moveTo(0, -0.49)
      k.bezierCurveTo(-0.13 * s, -0.5, -0.1 * s, -0.62, -0.03 * s, -0.66 - 0.05 * s)
      k.bezierCurveTo(-0.02 * s, -0.72, 0.01, -0.74, 0.02 * s, -0.68 - 0.16 * s)
      k.bezierCurveTo(0.05 * s, -0.7, 0.14 * s, -0.56, 0, -0.49)
      k.fillStyle = f
      k.fill()
    }
    plamen(1, '#ff7a2b')
    plamen(0.68, '#ffbe3d')
    plamen(0.36, '#fff6cc')
  }
  private lampa(a: number, b: number, z: number) {
    const { k } = this
    // Lavička pod lampou.
    this.kvader('#4a4f57', a + 0.56, a + 0.62, b + 0.18, b + 0.82, z, z + 0.18)
    this.kvader('#c58a54', a + 0.52, a + 0.78, b + 0.14, b + 0.86, z + 0.18, z + 0.25)
    this.kvader('#c58a54', a + 0.5, a + 0.55, b + 0.14, b + 0.86, z + 0.32, z + 0.54)
    this.rovno(a + 0.3, b + 0.5, z)
    k.fillStyle = this.f('#3d4650', 'l')
    k.fillRect(-0.045, -0.05, 0.09, 0.07)
    k.fillRect(-0.02, -0.82, 0.04, 0.8)
    this.ziara(a + 0.3, b + 0.5, z + 1.78, 0.8, '255,200,110', 0.8)
    this.rovno(a + 0.3, b + 0.5, z)
    const g = k.createRadialGradient(-0.03, -0.92, 0.01, 0, -0.89, 0.105)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, this.noc ? '#ffc766' : '#f4e6c4')
    k.fillStyle = g
    k.beginPath()
    k.arc(0, -0.89, 0.1, 0, 7)
    k.fill()
    k.fillStyle = this.f('#3d4650', 'l')
    k.beginPath()
    k.ellipse(0, -0.965, 0.085, 0.035, 0, 0, 7)
    k.fill()
  }
  private most(a: number, b: number, z: number) {
    const voda = (x: number, y: number) => this.st(x, y)[0] === 'priekopa'
    // Most ide naprieč vodou; bez vody tam, kde naň niečo nadväzuje.
    const naA = (voda(a, b - 1) || voda(a, b + 1)) && !(voda(a - 1, b) && voda(a + 1, b)) ? true : !(voda(a - 1, b) || voda(a + 1, b)) && (this.st(a - 1, b).includes('most') || this.st(a + 1, b).includes('most'))
    const P = 8
    const vz = (t: number) => z + 0.1 + 0.3 * Math.sin(Math.PI * t)
    const q = (t: number, s: number, h: number): readonly [number, number, number] => (naA ? [a - 0.08 + t * 1.16, b + s, h] : [a + s, b - 0.08 + t * 1.16, h])
    const zabradlie = (s: number) => {
      const { k } = this
      k.setTransform(1, 0, 0, 1, 0, 0)
      k.strokeStyle = this.f('#7a4d2a', 'l')
      k.lineWidth = Math.max(1, this.m * 0.045)
      k.beginPath()
      for (let i = 0; i <= P; i++) k.lineTo(...this.bod(...q(i / P, s, vz(i / P) + 0.42)))
      for (let i = 0; i <= P; i += 2) {
        k.moveTo(...this.bod(...q(i / P, s, vz(i / P))))
        k.lineTo(...this.bod(...q(i / P, s, vz(i / P) + 0.42)))
      }
      k.stroke()
    }
    zabradlie(0.14)
    for (let i = 0; i < P; i++) {
      const [t0, t1] = [i / P, (i + 1) / P]
      this.mnoho(this.f(i % 2 ? '#c48d55' : '#b57d47', 'h'), [q(t0, 0.1, vz(t0)), q(t1, 0.1, vz(t1)), q(t1, 0.9, vz(t1)), q(t0, 0.9, vz(t0))])
      this.mnoho(this.f('#8a5a33', naA ? 'l' : 'p'), [q(t0, 0.9, vz(t0)), q(t1, 0.9, vz(t1)), q(t1, 0.9, vz(t1) - 0.13), q(t0, 0.9, vz(t0) - 0.13)])
    }
    zabradlie(0.86)
  }
}

// ─────────── obloha ───────────

/** Obloha sady cez celé plátno; kreslí sa zvlášť a len pri zmene veľkosti, sady alebo dňa. */
export function nakresliOblohu(k: K, w: number, h: number, sada: Sada, noc: boolean): void {
  const hrad = sada === 'hrad'
  const g = k.createLinearGradient(0, 0, 0, h)
  const farby = noc ? (hrad ? ['#0d1238', '#232a66', '#4b3f7c'] : ['#0a1230', '#1b2c5c', '#3d4a80']) : hrad ? ['#7fc0e8', '#bfe2ee', '#fdebc8'] : ['#6fc3e6', '#b9e5ee', '#fde3d2']
  farby.forEach((f, i) => g.addColorStop([0, 0.52, 1][i]!, f))
  k.fillStyle = g
  k.fillRect(0, 0, w, h)
  const m = Math.min(w, h)
  if (noc) {
    for (let i = 0; i < 90; i++) {
      k.globalAlpha = 0.3 + zrno(i, 3) * 0.7
      k.fillStyle = zrno(i, 9) > 0.7 ? '#ffe9b8' : '#ffffff'
      k.beginPath()
      k.arc(zrno(i, 1) * w, zrno(i, 2) * h * 0.72, m * (0.0012 + zrno(i, 4) ** 4 * 0.0036), 0, 7)
      k.fill()
    }
    k.globalAlpha = 1
    const [x, y, r] = [w * 0.17, h * 0.13, m * 0.055]
    const z = k.createRadialGradient(x, y, r * 0.6, x, y, r * 4)
    z.addColorStop(0, 'rgb(220 226 255 / 0.4)')
    z.addColorStop(1, 'rgb(220 226 255 / 0)')
    k.fillStyle = z
    k.fillRect(0, 0, w, h)
    const c = k.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r)
    c.addColorStop(0, '#fffdf0')
    c.addColorStop(1, '#e3dcc2')
    k.fillStyle = c
    k.beginPath()
    k.arc(x, y, r, 0, 7)
    k.fill()
    k.fillStyle = 'rgb(160 150 130 / 0.25)'
    for (const [dx, dy, q] of [[0.3, -0.2, 0.2], [-0.25, 0.3, 0.26], [0.35, 0.42, 0.13]] as const) {
      k.beginPath()
      k.arc(x + dx * r, y + dy * r, q * r, 0, 7)
      k.fill()
    }
  } else {
    const [x, y] = [w * 0.14, h * 0.1]
    const z = k.createRadialGradient(x, y, m * 0.02, x, y, m * 0.6)
    z.addColorStop(0, 'rgb(255 248 214 / 0.95)')
    z.addColorStop(0.12, 'rgb(255 242 196 / 0.55)')
    z.addColorStop(1, 'rgb(255 242 196 / 0)')
    k.fillStyle = z
    k.fillRect(0, 0, w, h)
  }
  // Obláčiky.
  for (const [x, y, s] of [[0.72, 0.1, 0.16], [0.4, 0.2, 0.11], [0.94, 0.27, 0.13], [0.04, 0.33, 0.12]] as const) {
    k.fillStyle = noc ? 'rgb(120 130 190 / 0.16)' : 'rgb(255 255 255 / 0.62)'
    k.beginPath()
    for (const [dx, dy, r] of [[-0.5, 0.06, 0.24], [-0.18, -0.08, 0.34], [0.2, -0.02, 0.29], [0.5, 0.08, 0.2]] as const) {
      k.moveTo(x * w + (dx + r) * s * m, y * h + dy * s * m)
      k.arc(x * w + dx * s * m, y * h + dy * s * m, r * s * m, 0, 7)
    }
    k.fill()
  }
  // Kopce pri hrade, mesto v diaľke pri meste.
  const vrstvy = noc ? ['rgb(38 42 92 / 0.9)', 'rgb(28 32 74)'] : hrad ? ['rgb(158 200 190 / 0.75)', 'rgb(150 196 148)'] : ['rgb(170 205 216 / 0.7)', 'rgb(186 210 196)']
  vrstvy.forEach((f, v) => {
    const y = h * (0.52 + v * 0.07)
    k.fillStyle = f
    if (hrad || v === 1) {
      k.beginPath()
      k.moveTo(0, h)
      k.lineTo(0, y)
      for (let i = 0; i <= 24; i++) k.lineTo((i / 24) * w, y - m * (0.05 * Math.sin(i * 0.62 + v * 2) + 0.03 * Math.sin(i * 1.3 + v)))
      k.lineTo(w, h)
      k.fill()
      return
    }
    const pocet = Math.ceil(w / (m * 0.075))
    for (let i = 0; i < pocet; i++) {
      const vys = m * (0.06 + zrno(i, 41) * 0.2)
      const [x, s] = [i * m * 0.075, m * (0.05 + zrno(i, 43) * 0.03)]
      k.fillStyle = f
      k.fillRect(x, y - vys, s, h - y + vys)
      if (!noc) continue
      k.fillStyle = 'rgb(255 210 130 / 0.55)'
      for (let j = 0; j < 14; j++) if (zrno(i, j, 47) > 0.66) k.fillRect(x + s * (0.16 + (j % 3) * 0.27), y - vys + m * 0.014 + Math.floor(j / 3) * m * 0.022, s * 0.13, m * 0.009)
    }
  })
}

/** Šírka políčka a zadný roh podložky tak, aby sa do plátna zmestila podložka aj to, čo na nej stojí. */
export function umiestni(w: number, h: number, najvyssie: number): readonly [number, number, number] {
  const nad = Math.max(3.2, najvyssie + 0.6) / 2
  const vys = N / 2 + nad + 1.1
  const m = Math.min(w / (N + 0.5), h / vys)
  return [m, w / 2, (h - vys * m) / 2 + nad * m]
}

/** Jeden diel do poličky alebo celá stavba na ukážku. */
export function nakresliDiel(p: HTMLCanvasElement, d: Diel, sada: Sada): void {
  const ostrost = Math.min(3, devicePixelRatio || 1)
  const [w, h] = [p.clientWidth * ostrost, p.clientHeight * ostrost]
  if (w < 8) return
  p.width = w
  p.height = h
  const plocha = popis(d).zem ? 0.02 : popis(d).v < 1 ? 0.7 : popis(d).v
  const vys = 0.62 + plocha / 2
  const m = Math.min((w * 0.94) / 1.24, (h * 0.96) / vys)
  const k = new Kreslic(p.getContext('2d')!, m, w / 2, h * 0.98 - m * 0.56)
  k.samostatny(d, sada)
}
