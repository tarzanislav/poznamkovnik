// SPDX-License-Identifier: MPL-2.0
// Kreslenie celej pohľadnice. Každá vec sa namaľuje raz do zásoby a pri ťahaní sa už len kladie; rovnaký kód kreslí
// obrazovku, náhľady aj obrázok na uloženie.

import { farba as pastelka } from '../tvorive/farby'
import type { IdNalepky } from './nalepky'
import { doKruhu, druh, type FarbaPapiera, farbaPisma, FARBY, HRUBKY, type Karta, type Meraj, PAPIERE, type Rez, type Riadok, rozloz, type Rozlozenie, sirka, type Vec, type VecText, type VecVazba, type VlastnaNalepka, vyska } from './logika'
import { druhKvetu } from './kvety'
import { kresliPapier } from './papier'
import { type Rastlina, STRED, STUHA_LADENIA } from './skladba'
import { ci, el, h, jas, m, nahodnyOkraj, ob, type Odtlacok, odtlac, type Pero, platno, poloz, ton } from './stetec'
import { kresliKyticu, kresliVeniec, STRED_PAPIERA } from './viazanie'

export const OKRAJ_NALEPKY = 3.2
const AZBUKA = /\p{Script=Cyrillic}/u
const VAHA: Readonly<Record<Rez, number>> = { silny: 750, jemny: 380, kurziva: 540 }
const RODINA = "Atkinson, 'Segoe UI', system-ui, sans-serif"
/** Kurzívu azbuky písmo aplikácie nemá, preto sa nakloní rovné. */
const naklonene = (rez: Rez, t: string) => rez === 'kurziva' && AZBUKA.test(t)
const pismo = (rez: Rez, v: number, t: string) => `${rez === 'kurziva' && !AZBUKA.test(t) ? 'italic ' : ''}${VAHA[rez]} ${v}px ${RODINA}`
const MEDZERY: Readonly<Record<Rez, number>> = { silny: -0.005, jemny: 0.03, kurziva: 0 }

let merac: CanvasRenderingContext2D | undefined
/** Šírka textu v jednotkách; písmena v plátne majú rovnaké medzery ako pri kreslení. */
export const meraj = (rez: Rez): Meraj => (t, v) => {
  merac ??= platno(1, 1)[1]
  merac.font = pismo(rez, 100, t)
  return (merac.measureText(t).width / 100 + Math.max(0, t.length - 1) * MEDZERY[rez]) * v
}
/** Rezy písma, ktoré treba na tieto pohľadnice. Bez nich by sa prvýkrát ukázalo náhradné písmo. Vráti, či niektorý pribudol. */
export async function pripravPismo(karty: readonly Karta[]): Promise<boolean> {
  const treba = new Map<string, string>()
  for (const k of karty) for (const v of k.veci) if ((v.d === 't' || v.d === 'e') && v.t) treba.set(pismo(v.rez, 20, v.t), (treba.get(pismo(v.rez, 20, v.t)) ?? '') + v.t)
  const chyba = [...treba].filter(([p, t]) => !document.fonts.check(p, t))
  await Promise.allSettled(chyba.map(([p, t]) => document.fonts.load(p, t)))
  return chyba.length > 0
}

function napis(c: CanvasRenderingContext2D, r: Rozlozenie, rez: Rez, farba: string, kam: VecText['kam'], posunY = 0, posunX = 0): void {
  c.fillStyle = farba
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
  for (const q of r.riadky) riadok(c, q, rez, (kam === 'vlavo' ? -r.w / 2 : kam === 'vpravo' ? r.w / 2 - q.w : -q.w / 2) + posunX, q.y + posunY)
}
function riadok(c: CanvasRenderingContext2D, q: Riadok, rez: Rez, x: number, y: number): void {
  c.save()
  c.translate(x, y)
  if (naklonene(rez, q.t)) c.transform(1, 0, -0.2, 1, 0, 0)
  c.font = pismo(rez, q.v, q.t)
  if (MEDZERY[rez] === 0) c.fillText(q.t, 0, 0)
  else {
    // Medzery medzi písmenami kreslíme sami, staršie Safari ich v plátne nepozná.
    let p = 0
    const znaky = Array.from(q.t)
    for (let i = 0; i < znaky.length; i++) {
      c.fillText(znaky[i]!, p, 0)
      // Šírka predpony drží aj dvojice písmen, ktoré sa k sebe pritúlia.
      p = c.measureText(znaky.slice(0, i + 1).join('')).width + (i + 1) * MEDZERY[rez] * q.v
    }
  }
  c.restore()
}

// ── Štítky ──
interface Podklad {
  readonly w: number
  readonly h: number
  readonly kresli: (s: Pero) => void
  /** O koľko je text posunutý od stredu. */
  readonly x?: number
  readonly y: number
}
const VNUTRO_STITKA = 0.5
/** Polovičné rozmery podkladu a jeho kresba podľa rozmerov textu. */
function podklad(v: VecText, r: Rozlozenie): Podklad {
  const f = PAPIERE[v.pf]
  const q = r.riadky[0]!.v
  const [w, d] = [r.w / 2, r.h / 2]
  const linka = jas(f) < 0.25 ? '#f1d9a4' : ton(f, -0.22)
  const papier = [ton(f, 0.02), f, ton(f, -0.025)]
  if (v.p === 'stuha') {
    const [a, b] = [w + q * 0.75, d + q * 0.3]
    const kon = Math.min(b * 1.5, q * 1.9)
    return {
      w: a + kon, h: b + b * 0.34, y: -b * 0.02,
      kresli: (s) => {
        s.z(() => {
          s.t(m(a - q * 0.5, -b * 0.66, a + kon, -b * 0.66, a + kon * 0.62, b * 0.34, a + kon, b * 1.32, a - q * 0.5, b * 1.32), [ton(f, -0.02), ton(f, -0.06), ton(f, -0.12)], 0.6)
          s.f(m(a - q * 0.5, b, a, b, a - q * 0.5, b * 1.32), ton(f, -0.3))
        })
        s.t(ob(-a, -b, a * 2, b * 2, 2), [ton(f, 0.035), f, ton(f, -0.05)], 0.6)
        for (const y of [-1, 1]) s.s(ci(-a + 3, y * (b - q * 0.13), a - 3, y * (b - q * 0.13)), linka, q * 0.028, 0.75)
      },
    }
  }
  if (v.p === 'odznak') {
    const R = okolo(r) + q * 0.42
    return {
      w: R * 1.13, h: R * 1.13, y: 0,
      kresli: (s) => {
        const b: number[] = []
        const n = 18
        for (let i = 0; i < n * 2; i++) b.push(Math.cos((i / n) * Math.PI) * R * (i % 2 ? 1.05 : 1.13), Math.sin((i / n) * Math.PI) * R * (i % 2 ? 1.05 : 1.13))
        s.t(h(...b), papier, 0.5, 0)
        s.s(el(0, 0, R * 0.985), linka, R * 0.014, 0.85).s(el(0, 0, R * 0.945), linka, R * 0.006, 0.7)
      },
    }
  }
  if (v.p === 'visacka') {
    const [a, b, z] = [w + q * 0.62, d + q * 0.48, Math.min(q * 0.9, d + q * 0.3)]
    const lavy = a + q * 0.95
    const posun = (lavy - a - 8) / 2
    return {
      w: (lavy + a + 8) / 2, h: b + q * 0.1, x: posun, y: 0,
      kresli: (s) => void s.u(posun, 0, 0, 1, () => {
        // Otvor so šnúrkou je vľavo, text preto ostáva v strede zvyšku.
        const d2 = `M${-lavy + z} ${-b}L${a} ${-b}C${a + 6} ${-b} ${a + 8} ${-b + 4} ${a + 8} ${-b + 10}L${a + 8} ${b - 10}C${a + 8} ${b - 4} ${a + 6} ${b} ${a} ${b}L${-lavy + z} ${b}L${-lavy} ${b - z * 0.8}L${-lavy} ${-b + z * 0.8}Z`
        s.t(d2, papier, 0.5, 0)
        const o = -lavy + q * 0.52
        s.s(el(o, 0, q * 0.19), linka, q * 0.09).f(el(o, 0, q * 0.16), '#5a4338')
        s.st(ci(o, 0, o - q * 0.35, -q * 0.5, o - q * 0.1, -b - q * 0.05), '#c79a68', q * 0.07).st(ci(o, 0, o + q * 0.1, -q * 0.5, o + q * 0.42, -b - q * 0.02), '#c79a68', q * 0.07)
      }),
    }
  }
  if (v.p === 'utrzok') {
    const [a, b] = [w + q * 0.8, d + q * 0.5]
    return {
      w: a + q * 0.12, h: b + q * 0.12, y: 0,
      kresli: (s) => void s.f(nahodnyOkraj(a + q * 0.1, b + q * 0.1, q * 0.3, 5), ['#ffffff', '#fbf5ea']).f(nahodnyOkraj(a, b, q * 0.3, 5), papier),
    }
  }
  const [a, b] = [w + q * 0.72, d + q * VNUTRO_STITKA]
  return {
    w: a, h: b, y: 0,
    kresli: (s) => {
      s.t(ob(-a, -b, a * 2, b * 2, q * 0.2), papier, 0.45, 0)
      const o = q * 0.15
      s.s(ob(-a + o, -b + o, (a - o) * 2, (b - o) * 2, q * 0.12), linka, Math.max(1.4, q * 0.026), 0.8)
    },
  }
}
/** Najmenší kruh okolo riadkov textu. */
const okolo = (r: Rozlozenie) => Math.max(...r.riadky.map((x) => Math.hypot(x.w / 2, Math.max(Math.abs(x.y - x.v * 0.78), Math.abs(x.y + x.v * 0.2)))))
/** Riadky textu na štítku. Odznak je okrúhly, preto si vyberie také zalomenie, pri ktorom je najmenší. */
function riadky(k: Karta, v: VecText): Rozlozenie {
  const pri = (podiel: number) => rozloz(v.t, v.v, sirka(k) * podiel, v.nadpis, meraj(v.rez))
  if (v.p !== 'odznak') return pri(v.p === 'stuha' ? 0.66 : 0.76)
  return [0.46, 0.36, 0.28, 0.22].map(pri).reduce((a, b) => (b.riadky[0]!.v >= a.riadky[0]!.v * 0.99 && okolo(b) < okolo(a) ? b : a), pri(0.56))
}

/** Polovica šírky a výšky veci na papieri, bez otočenia. */
export function rozmer(k: Karta, v: Vec): readonly [number, number] {
  if (v.d === 't') {
    const p = podklad(v, riadky(k, v))
    return [p.w, p.h]
  }
  if (v.d === 'k') return [v.v * 0.47, v.v * 0.49]
  if (v.d === 'e') return [v.v / 2, v.v / 2]
  const vys = v.d === 'n' ? (druh(v.i).vyska ?? 50) : 50
  const o = v.d === 'n' && druh(v.i).bezOkraja ? 0 : OKRAJ_NALEPKY
  return [(v.v * (50 + o)) / 100, (v.v * (vys + o)) / 100]
}

/** Prianie je v každom jazyku inak dlhé: text, ktorý by presahoval papier, sa zmenší. */
export function vmestnaj(k: Karta): Karta {
  const w = sirka(k)
  return {
    ...k,
    veci: k.veci.map((v) => {
      if (v.d !== 't') return v
      let q = v
      while (q.v > 30 && rozmer(k, q)[0] > Math.min(q.x, w - q.x) - 14) q = { ...q, v: Math.round(q.v * 9.6) / 10 }
      return q
    }),
  }
}

/** Farba stuhy kytice. */
export const farbaStuhy = (v: Pick<VecVazba, 'stuha' | 'ladenie'>): string => FARBY[v.stuha] ?? STUHA_LADENIA[v.ladenie]

export function kresliVlastnu(s: Pero, n: VlastnaNalepka): void {
  const [x, y, z] = n.o
  s.u(-x * z * 0.05, -y * z * 0.05, 0, 0.05 * z, () => {
    for (const t of n.t) {
      const c = s.c
      c.save()
      if (t.f === 0) c.globalCompositeOperation = 'destination-out'
      const f = t.f === 0 ? '#000000' : pastelka(t.f, false)
      if (t.b.length === 2) s.f(el(t.b[0]!, t.b[1]!, HRUBKY[t.h]! / 2), f)
      else {
        if (t.p) s.f(h(...t.b), f)
        s.s(t.p ? h(...t.b) : ci(...t.b), f, HRUBKY[t.h]!)
      }
      c.restore()
    }
  })
}

// ── Zásoba hotových vecí ──
interface Zaznam {
  readonly k: number
  readonly o: Odtlacok
  /** Pri texte veľkosť písma, v ktorej vznikol; pri ťahaní sa obrázok len natiahne. */
  readonly v: number
  /** Kedy ho naposledy bolo treba (poradie kreslenia). */
  kedy: number
}
export class Kreslic {
  private readonly zasoba = new Map<string, Zaznam>()
  /** Koľko vecí sa už nakreslilo v plnej ostrosti. */
  private ostrych = 0
  private papier: { readonly kluc: string; readonly p: HTMLCanvasElement } | undefined
  vlastne: readonly VlastnaNalepka[] = []
  /** `strop` je najväčší rozmer jednej veci v bodoch; väčšia sa už len natiahne, aby telefón nečakal. */
  constructor(private readonly najviac = 90, private readonly strop = 860, /** Koľko bodov smú mať všetky obrázky spolu. */ private readonly pamat = 14e6) {}
  private poradie = 0

  /** Nové písmo alebo zmenená vlastná nálepka. */
  zabudni(len = ''): void {
    for (const k of [...this.zasoba.keys()]) if (k.startsWith(len)) this.zasoba.delete(k)
  }
  /** Najdlhšie nepoužité idú preč; čo je na pohľadnici práve teraz, ostane vždy. */
  private uprac(): void {
    let bodov = 0
    for (const z of this.zasoba.values()) bodov += z.o.obraz.width * z.o.obraz.height
    for (const [k, z] of this.zasoba) {
      if ((bodov <= this.pamat && this.zasoba.size <= this.najviac) || z.kedy >= this.poradie - 1) return
      bodov -= z.o.obraz.width * z.o.obraz.height
      this.zasoba.delete(k)
    }
  }
  /** `k` je počet bodov na jednotku kresby. Počas ťahania stačí aj obrázok v inej veľkosti. */
  private zaznam(kluc: string, k: number, presne: boolean, v: number, sprav: (k: number) => Odtlacok): Zaznam {
    const z = this.zasoba.get(kluc)
    if (z && (!presne || (z.v === v && z.k >= k * 0.97 && z.k <= k * 2.1))) {
      z.kedy = this.poradie
      this.zasoba.delete(kluc)
      this.zasoba.set(kluc, z)
      return z
    }
    // Kým sa nezaostrí, stačí rýchla hrubá podoba.
    const q = k * (presne ? 1.08 : 0.42)
    const nove: Zaznam = { k: q, v, o: sprav(q), kedy: this.poradie }
    if (presne) this.ostrych++
    this.zasoba.delete(kluc)
    this.zasoba.set(kluc, nove)
    this.uprac()
    return nove
  }
  private vezmi(kluc: string, k: number, presne: boolean, sprav: (k: number) => Odtlacok): Odtlacok {
    return this.zaznam(kluc, k, presne, 0, sprav).o
  }

  nalepka(i: IdNalepky, f: number, k: number, presne = true): Odtlacok {
    const d = druh(i)
    return this.vezmi(`n${i}${f}`, this.naStrop(k, 112), presne, (q) => odtlac((s) => d.kresli(s, (d.farba && FARBY[f]) ?? d.farba ?? ''), q, 50, d.vyska ?? 50, d.bezOkraja ? 0 : OKRAJ_NALEPKY))
  }
  private naStrop(k: number, strana: number): number {
    return Math.min(k, this.strop / strana)
  }
  /** Samotný kvet alebo vetvička bez okraja, do výberu kytice. */
  rastlina(i: Rastlina, k: number): Odtlacok {
    return this.vezmi(`r${i}`, k, true, (q) => odtlac((s) => druhKvetu(i).kresli(s, druhKvetu(i).farba), q))
  }
  vlastna(i: string, k: number, presne = true): Odtlacok | undefined {
    const n = this.vlastne.find((x) => x.id === i)
    return n && this.vezmi(`v${i}`, this.naStrop(k, 112), presne, (q) => odtlac((s) => kresliVlastnu(s, n), q, 50, 50, OKRAJ_NALEPKY, 2.6, true))
  }
  vazba(v: VecVazba, k: number, presne = true): Odtlacok {
    const kluc = JSON.stringify([v.d, v.druhy, v.hustota, v.ladenie, v.zarodok, v.stuha, v.d === 'e' ? [v.t, v.a, v.rez, v.nadpis, v.kam] : 0])
    return this.vezmi(kluc, this.naStrop(k, 160), presne, (q) =>
      odtlac((s) => {
        const x = { druhy: v.druhy, hustota: v.hustota, ladenie: v.ladenie, zarodok: v.zarodok, stuha: farbaStuhy(v) }
        if (v.d === 'k') return kresliKyticu(s.c, q, x)
        kresliVeniec(s.c, q, x)
        if (v.t.trim()) napis(s.c, doKruhu(v.t, STRED * 0.93, v.nadpis, meraj(v.rez)), v.rez, farbaPisma(v.a, STRED_PAPIERA), v.kam)
      }, q, 100, 100),
    )
  }
  private text(karta: Karta, v: VecText, k: number, presne: boolean): Zaznam {
    return this.zaznam(JSON.stringify([v.t, v.a, v.rez, v.nadpis, v.kam, v.p, v.pf, karta.naSirku]), k, presne, v.v, (q) => {
      const r = riadky(karta, v)
      const p = podklad(v, r)
      return odtlac((s) => (p.kresli(s), napis(s.c, r, v.rez, farbaPisma(v.a, PAPIERE[v.pf]), v.kam, p.y, p.x)), q, p.w, p.h, 0, 9)
    })
  }

  vec(c: CanvasRenderingContext2D, karta: Karta, v: Vec, k: number, presne = true): void {
    if (v.d === 'n') {
      const d = druh(v.i)
      poloz(c, this.nalepka(v.i, v.f, (k * v.v) / 100, presne), v.x, v.y, v.v / 100, v.u, v.zr, d.bezOkraja === 'farba' ? 0 : d.bezOkraja ? 0.24 : 0.36, 1.5)
    } else if (v.d === 'v') {
      const o = this.vlastna(v.i, (k * v.v) / 100, presne)
      if (o) poloz(c, o, v.x, v.y, v.v / 100, v.u, v.zr, 0.36, 1.5)
    } else if (v.d === 't') {
      const z = this.text(karta, v, k, presne)
      poloz(c, z.o, v.x, v.y, v.v / z.v, v.u, false, 0.36, 2)
    } else poloz(c, this.vazba(v, (k * v.v) / 200, presne), v.x, v.y, v.v / 200, v.u, v.zr && v.d === 'k', 0.26, 1.6)
  }

  private vrstvy: { readonly pod: readonly Vec[]; readonly nad: readonly Vec[]; readonly k: number; readonly dole: HTMLCanvasElement; readonly hore: HTMLCanvasElement | undefined } | undefined
  /** Pohľadnica, na ktorej sa hýbe len vec `i`: čo je pod ňou a nad ňou, sa nakreslí raz a potom sa len kladie. */
  hybe(c: CanvasRenderingContext2D, karta: Karta, k: number, i: number, z = 1): void {
    const v = karta.veci[i]
    if (!v) return this.karta(c, karta, k)
    const [pod, nad] = [karta.veci.slice(0, i), karta.veci.slice(i + 1)]
    const rovnake = (a: readonly Vec[], b: readonly Vec[]) => a.length === b.length && a.every((x, j) => x === b[j])
    let w = this.vrstvy
    if (!w || w.k !== k || !rovnake(w.pod, pod) || !rovnake(w.nad, nad)) {
      const [dole, cd] = platno(sirka(karta) * k, vyska(karta) * k)
      this.karta(cd, { ...karta, veci: pod }, k, false)
      let hore: HTMLCanvasElement | undefined
      if (nad.length > 0) {
        const [p, ch] = platno(dole.width, dole.height)
        ch.setTransform(k, 0, 0, k, 0, 0)
        for (const x of nad) this.vec(ch, karta, x, k, false)
        hore = p
      }
      w = this.vrstvy = { pod, nad, k, dole, hore }
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(w.dole, 0, 0)
    c.setTransform(k, 0, 0, k, 0, 0)
    c.save()
    c.translate(v.x, v.y)
    c.scale(z, z)
    c.translate(-v.x, -v.y)
    this.vec(c, karta, v, k, false)
    c.restore()
    c.setTransform(1, 0, 0, 1, 0, 0)
    if (w.hore) c.drawImage(w.hore, 0, 0)
  }

  /** Pripraví v plnej ostrosti jednu vec, ktorá ju ešte nemá. Vráti `false`, keď je všetko ostré. */
  zaostri(karta: Karta, k: number): boolean {
    const pred = this.ostrych
    for (const v of karta.veci) {
      if (v.d === 'n') this.nalepka(v.i, v.f, (k * v.v) / 100)
      else if (v.d === 'v') this.vlastna(v.i, (k * v.v) / 100)
      else if (v.d === 't') this.text(karta, v, k, true)
      else this.vazba(v, (k * v.v) / 200)
      if (this.ostrych !== pred) return true
    }
    return false
  }
  /** Celá pohľadnica do plátna, ktoré má `k` bodov na jednotku. */
  karta(c: CanvasRenderingContext2D, karta: Karta, k: number, presne = true): void {
    this.vrstvy = undefined
    this.poradie++
    const [w, v] = [sirka(karta), vyska(karta)]
    const kluc = JSON.stringify([karta.p, karta.naSirku, k])
    if (this.papier?.kluc !== kluc) {
      const [p, cp] = platno(w * k, v * k)
      cp.scale(k, k)
      kresliPapier(cp, k, w, v, karta.p)
      this.papier = { kluc, p }
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(this.papier.p, 0, 0)
    c.setTransform(k, 0, 0, k, 0, 0)
    for (const x of karta.veci) this.vec(c, karta, x, k, presne)
  }
}

/** Obrázok na uloženie a poslanie: kratšia strana má 1500 bodov, stačí aj na vytlačenie na formát A6. */
export async function obrazKarty(karta: Karta, vlastne: readonly VlastnaNalepka[]): Promise<HTMLCanvasElement> {
  await pripravPismo([karta])
  const K = 1.5
  const k = new Kreslic(90, 2000)
  k.vlastne = vlastne
  const [p, c] = platno(sirka(karta) * K, vyska(karta) * K)
  k.karta(c, karta, K)
  return p
}
/** Podklad textu do výberu: dva riadky namiesto písma. */
export function vzorkaStitka(c: CanvasRenderingContext2D, w: number, v: number, p: VecText['p'], pf: FarbaPapiera): void {
  const r: Rozlozenie = { riadky: [{ t: '', v: 30, y: 0, w: p === 'odznak' ? 44 : 84 }], w: p === 'odznak' ? 44 : 84, h: 32 }
  const t = podklad({ p, pf } as VecText, r)
  const k = Math.min(w / (t.w * 2 + 16), v / (t.h * 2 + 16))
  poloz(c, odtlac((s) => (t.kresli(s), void s.s(ci(-r.w * 0.36, t.y - 6, r.w * 0.36, t.y - 6), farbaPisma('tmava', PAPIERE[pf]), 6, 0.85).s(ci(-r.w * 0.22, t.y + 8, r.w * 0.22, t.y + 8), farbaPisma('tmava', PAPIERE[pf]), 4, 0.6)), k, t.w, t.h, 0, 7), w / 2, v / 2, k, 0)
}
