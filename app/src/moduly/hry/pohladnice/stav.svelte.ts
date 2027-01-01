// SPDX-License-Identifier: MPL-2.0
// Otvorená pohľadnica: čo na nej je, čo je vybrané, kroky späť a znova. Obrazovka aj ponuky menia len cez tento stav.

import { oznam } from '../../../lib/toasty.svelte'
import { novyZarodok } from '../nahoda'
import { htxt } from '../texty.svelte'
import { zahraj } from '../zvuky.svelte'
import { rozmer } from './kresli'
import { type IdNalepky, NALEPKY } from './nalepky'
import { type Karta, naMedze, NAJVIAC_VECI, otocPapier, type Papier, PISMO, type Pismo, umiestni, type Vec, type VecText, type VecVazba, type VlastnaNalepka, vrstva, volneMiesto, zmaz, zmenVec } from './logika'

export const SIRKA_NALEPKY = 250

export class Stav {
  karta = $state.raw<Karta>() as Karta
  /** Poradie vybranej veci, −1 nič. */
  vybrana = $state(-1)
  private predosle = $state.raw<readonly Karta[]>([])
  private vratene = $state.raw<readonly Karta[]>([])
  /** Posledné zmazanie pre čítačku. */
  sprava = $state('')
  /** Práve pridaná vec krátko vyskočí. */
  pribudla = $state.raw<{ readonly i: number; readonly od: number }>()
  private readonly ulozena: (k: Karta) => void

  constructor(karta: Karta, ulozena: (k: Karta) => void) {
    this.karta = karta
    this.ulozena = ulozena
  }
  get vec(): Vec | undefined {
    return this.karta.veci[this.vybrana]
  }
  get daSaSpat(): boolean {
    return this.predosle.length > 0
  }
  get daSaZnova(): boolean {
    return this.vratene.length > 0
  }
  /** Zmena, ktorá sa dá vrátiť. Počas ťahania sa mení len `karta` a `odkedy` je stav pred ním. */
  zapis(k: Karta, odkedy = this.karta): void {
    if (k === odkedy) return
    this.predosle = [...this.predosle.slice(-79), odkedy]
    this.vratene = []
    this.karta = { ...k, cas: Date.now() }
    this.ulozena(this.karta)
  }
  krok(dopredu: boolean): void {
    const zo = dopredu ? this.vratene : this.predosle
    const k = zo.at(-1)
    if (!k) return
    if (dopredu) ((this.vratene = zo.slice(0, -1)), (this.predosle = [...this.predosle, this.karta]))
    else ((this.predosle = zo.slice(0, -1)), (this.vratene = [...this.vratene, this.karta]))
    this.karta = k
    if (this.vybrana >= k.veci.length) this.vybrana = -1
    zahraj('spat')
    this.ulozena(k)
  }
  vyber(i: number): void {
    if (i === this.vybrana) return
    this.vybrana = i
    if (i >= 0) zahraj('vyber')
  }
  zmenVybranu(z: Partial<Vec>): void {
    const v = this.vec
    if (v) this.zapis(zmenVec(this.karta, this.vybrana, { ...v, ...z } as Vec))
  }
  papier(z: Partial<Papier>): void {
    this.zapis({ ...this.karta, p: { ...this.karta.p, ...z } })
    zahraj('otoc')
  }
  otoc(): void {
    this.zapis(otocPapier(this.karta))
    zahraj('otoc')
  }

  pridaj(v: Vec): boolean {
    if (this.karta.veci.length >= NAJVIAC_VECI) {
      oznam(htxt().pohladnice.plna)
      return false
    }
    this.zapis({ ...this.karta, veci: [...this.karta.veci, v] })
    this.vybrana = this.karta.veci.length - 1
    this.pribudla = { i: this.vybrana, od: performance.now() }
    zahraj('poloz')
    return true
  }
  /** Voľné miesto na novú vec. Zakryť text je horšie ako zakryť nálepku. */
  private miesto(w: number, h: number): readonly [number, number] {
    const k = this.karta
    return volneMiesto(k, w, h, k.veci.map((v) => [v.x, v.y, ...rozmer(k, v), v.d === 't' ? 6 : v.d === 'e' ? 3 : v.d === 'k' ? 2 : 1] as const))
  }
  pridajNalepku(i: IdNalepky, f = -1): void {
    const v = SIRKA_NALEPKY * ('v' in NALEPKY[i] ? (NALEPKY[i] as { v: number }).v : 1)
    const [x, y] = this.miesto(v / 2, v / 2)
    // Mierne pootočená vyzerá ako nalepená rukou; páska a známka nie viac ako o pár stupňov.
    this.pridaj({ d: 'n', i, f, x, y, v, u: Math.round(Math.random() * 12 - 6), zr: false })
  }
  pridajVlastnu(n: VlastnaNalepka): void {
    const [x, y] = this.miesto(SIRKA_NALEPKY / 2, SIRKA_NALEPKY / 2)
    this.pridaj({ d: 'v', i: n.id, x, y, v: SIRKA_NALEPKY, u: 0, zr: false })
  }
  pridajText(t: string, z: Partial<VecText> = {}): void {
    const v: VecText = { ...PISMO, d: 't', t, p: 'listok', pf: 'biela', x: 500, y: 500, v: 78, u: 0, zr: false, ...z }
    const [x, y] = this.miesto(...rozmer(this.karta, v))
    this.pridaj({ ...v, x, y })
  }
  pridajVazbu(d: 'k' | 'e', t: string): void {
    const v: VecVazba = { ...PISMO, d, t: d === 'e' ? t : '', x: this.karta.naSirku ? 700 : 500, y: this.karta.naSirku ? 500 : 620, v: 860, u: 0, zr: false, druhy: d === 'k' ? ['ruza', 'pivonka', 'margareta', 'eukalypt', 'zavoj'] : ['ruza', 'sasanka', 'ceresna', 'eukalypt', 'oliva'], hustota: 1, ladenie: d === 'k' ? 'ruzove' : 'broskynove', zarodok: novyZarodok(), stuha: -1 }
    this.pridaj(v)
  }
  pismo(z: Partial<Pismo>): void {
    this.zmenVybranu(z)
  }

  posun(x: number, y: number): void {
    const v = this.vec
    if (v) this.zapis(zmenVec(this.karta, this.vybrana, umiestni(v, this.karta, { x: v.x + x, y: v.y + y })))
  }
  zvacsi(krat: number): void {
    const v = this.vec
    if (v) this.zapis(zmenVec(this.karta, this.vybrana, umiestni(v, this.karta, { v: naMedze(v.d, v.v * krat) })))
  }
  pootoc(o: number): void {
    const v = this.vec
    if (v) this.zapis(zmenVec(this.karta, this.vybrana, umiestni(v, this.karta, { u: v.u + o })))
  }
  prevrat(): void {
    if (this.vec) this.zmenVybranu({ zr: !this.vec.zr })
    zahraj('otoc')
  }
  vrstva(o: 1 | -1): void {
    const [k, i] = vrstva(this.karta, this.vybrana, o)
    if (k === this.karta) return
    this.zapis(k)
    this.vybrana = i
    zahraj('vyber')
  }
  kopia(): void {
    const v = this.vec
    if (v) this.pridaj(umiestni(v, this.karta, { x: v.x + 60, y: v.y + 60 }))
  }
  zmaz(meno: string): void {
    if (!this.vec) return
    this.zapis(zmaz(this.karta, this.vybrana))
    this.vybrana = -1
    this.sprava = htxt().pohladnice.zmazane(meno)
    zahraj('spat')
  }
}

/** Meno veci pre čítačku a tlačidlá. */
export function menoVeci(v: Vec, vlastne: readonly VlastnaNalepka[]): string {
  const t = htxt().pohladnice
  if (v.d === 'n') return t.mena[v.i]
  if (v.d === 'v') return t.vlastna(vlastne.filter((n) => !n.skryta).findIndex((n) => n.id === v.i) + 1 || 1)
  if (v.d === 't') return `${t.casti.text}: ${v.t.replace(/\n/g, ' ')}`
  return v.d === 'k' ? t.kytica : v.t ? `${t.veniec}: ${v.t.replace(/\n/g, ' ')}` : t.veniec
}
