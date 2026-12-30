// SPDX-License-Identifier: MPL-2.0
//
// Zvonček nákupu (0019): čo pridali ostatní do spoločného zoznamu a človek to na tomto zariadení ešte nevidel (`nove`),
// a „zazvoň“ po tom, čo server potvrdil vec, ktorú pridal tento človek. Zvonček na serveri a „videné“ majú oba druhy
// spoločné (`zvoncek-servera.ts`).

import type { IdHex } from '@poznamkovnik/protokol'
import { objekt, zoznamTextov } from '../dokumenty/hodnoty'
import type { Id, NoveVNakupe, Polozka, Sledovane, Zoznam, Zrus, ZvoncekNakupu } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { NAKUP } from './obsah'
import { type OkolieZvonceka, type UlozenyZvoncek, ZvoncekNaServeri } from './zvoncek-servera'

/** Viac Id si netreba pamätať ani pri najdlhšom zozname. */
const PAMATAJ = 2_000

export interface PriestorNakupu {
  readonly kontext: { readonly id: IdHex }
  readonly zoznamy: { readonly hlavicky: { readonly vsetky: Sledovane<readonly Zoznam[]> }; polozky(zoznam: Id): Sledovane<readonly Polozka[]> }
}
export interface OkolieNakupu extends OkolieZvonceka {
  readonly rodina: Sledovane<PriestorNakupu | undefined>
}
/** `miestne`, kľúč `zvoncek`. */
interface Ulozene extends UlozenyZvoncek {
  /** Rodina, ktorej patrí `videne`; v inej sa začína odznova. */
  readonly prePriestor: IdHex
  /** Veci, ktoré človek v zozname už videl. */
  readonly videne: Readonly<Record<Id, readonly Id[]>>
  /** Zoznamy, do ktorých som pridal a na ktoré ešte treba zazvoniť, s číslom okruhu. */
  readonly zazvonit: Readonly<Record<Id, 0 | 1>>
}

export class ZvoncekZariadenia extends ZvoncekNaServeri<OkolieNakupu, Ulozene> implements ZvoncekNakupu {
  readonly nove = new Hodnota<readonly NoveVNakupe[]>([], false, () => void this.#sleduj())
  #priestor: PriestorNakupu | undefined
  readonly #odbery = new Map<Id, Zrus>()
  #zrusHlavicky: Zrus | undefined

  constructor(o: OkolieNakupu) {
    super(o, { zvoncek: 'zvoncek', videne: 'videne', modul: 'nakupy', kluc: NAKUP, kam: 'nakupy', znacka: 1, text: (t, skryty) => t.nakup(skryty) }, { prePriestor: '', videne: {}, zazvonit: {}, adresa: '' })
  }

  protected override precitaj(x: Readonly<Record<string, unknown>>): Ulozene {
    const videne = Object.fromEntries(Object.entries(objekt(x['videne'])).map(([k, v]) => [k, zoznamTextov(v)]))
    const zazvonit = Object.fromEntries(Object.entries(objekt(x['zazvonit'])).flatMap(([k, v]) => (v === 0 || v === 1 ? [[k, v] as const] : [])))
    return { prePriestor: String(x['prePriestor'] ?? ''), videne, adresa: String(x['adresa'] ?? ''), zazvonit: { ...zazvonit, ...this.u.zazvonit } }
  }

  override zatvor(): void {
    super.zatvor()
    this.#zrusHlavicky?.()
    for (const zrus of this.#odbery.values()) zrus()
  }

  // ───────── Čo je nové ─────────

  async #sleduj(): Promise<void> {
    if (this.o.spolocne) return this.nove.nastav([])
    await this.nacitanie
    this.#zacate = true
    this.o.rodina.subscribe((p) => {
      if (p === this.#priestor && this.#zrusHlavicky !== undefined) return
      this.#zrusHlavicky?.()
      for (const zrus of this.#odbery.values()) zrus()
      this.#odbery.clear()
      this.#priestor = p
      if (p === undefined) {
        this.#zrusHlavicky = undefined
        return this.#prepocitaj()
      }
      this.#zrusHlavicky = p.zoznamy.hlavicky.vsetky.subscribe((zoznamy) => {
        const zive = new Set(zoznamy.filter((z) => z.zmazane === undefined).map((z) => z.id))
        for (const [id, zrus] of this.#odbery) {
          if (zive.has(id)) continue
          zrus()
          this.#odbery.delete(id)
        }
        for (const id of zive) if (!this.#odbery.has(id)) this.#odbery.set(id, p.zoznamy.polozky(id).subscribe(() => this.#prepocitaj()))
        this.#prepocitaj()
      })
      this.#prepocitaj()
    })
  }

  #planovane = false
  /** Zmeny, ktoré prišli naraz, sa posúdia raz. */
  #prepocitaj(): void {
    if (this.#planovane || !this.#sledujeSa) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      if (!this.zatvorene) this.#porovnaj()
    })
  }
  /** Kým sa rodina nečíta, „nič nové“ by bola nepravda; kto sa opýta prvý raz (práca na pozadí v Androide), dostal by ju. */
  #zacate = false
  get #sledujeSa(): boolean {
    return this.#zacate && (this.#zrusHlavicky !== undefined || this.#priestor === undefined)
  }

  /** Veci, ktoré ešte treba kúpiť a pridal ich niekto iný. */
  #cudzie(p: PriestorNakupu, zoznam: Id): readonly Polozka[] {
    const ja = this.o.ja()
    return p.zoznamy.polozky(zoznam).hodnota().filter((x) => !x.odskrtnute && x.pridal !== ja)
  }

  #porovnaj(): void {
    const p = this.#priestor
    if (p === undefined) return this.#nastavNove([])
    const zoznamy = p.zoznamy.hlavicky.vsetky.hodnota().filter((z) => z.zmazane === undefined)
    if (!p.zoznamy.hlavicky.vsetky.nacitane() || zoznamy.some((z) => !p.zoznamy.polozky(z.id).nacitane())) return
    if (this.u.prePriestor !== p.kontext.id) {
      // Kto do rodiny práve vstúpil alebo aplikáciu práve aktualizoval, nemá mať nové všetko, čo tam už bolo.
      if (this.o.docitana()) this.zapamataj({ prePriestor: p.kontext.id, videne: Object.fromEntries(zoznamy.map((z) => [z.id, this.#cudzie(p, z.id).map((x) => x.id)])) })
      return this.#nastavNove([])
    }
    this.#nastavNove(zoznamy.flatMap((z) => {
      const videne = new Set(this.u.videne[z.id])
      const polozky = this.#cudzie(p, z.id).filter((x) => !videne.has(x.id))
      return polozky.length === 0 ? [] : [{ zoznam: z.id, priestor: p.kontext.id, polozky }]
    }))
  }
  #nastavNove(nove: readonly NoveVNakupe[]): void {
    if (!this.nove.nacitane() || JSON.stringify(nove) !== JSON.stringify(this.nove.nahliadni())) this.nove.nastav(nove)
  }

  async videne(zoznam: Id): Promise<void> {
    await this.nove.pripravene()
    const p = this.#priestor
    if (p === undefined || !p.zoznamy.hlavicky.vsetky.hodnota().some((z) => z.id === zoznam)) return
    this.zbadane()
    if (!this.nove.nahliadni().some((n) => n.zoznam === zoznam) || this.u.prePriestor !== p.kontext.id) return
    const zive = new Set(p.zoznamy.hlavicky.vsetky.hodnota().map((z) => z.id))
    const doteraz = Object.fromEntries(Object.entries(this.u.videne).filter(([id]) => zive.has(id)))
    this.zapamataj({ videne: { ...doteraz, [zoznam]: this.#cudzie(p, zoznam).map((x) => x.id).slice(-PAMATAJ) } })
    this.#porovnaj()
  }

  override spojenie(pripojene: boolean): void {
    super.spojenie(pripojene)
    this.#prepocitaj()
  }

  // ───────── Zazvonenie ostatným ─────────

  /** Človek na tomto zariadení pridal vec do zoznamu rodiny. */
  pridane(zoznam: Id, okruh: 0 | 1): void {
    this.zapamataj({ zazvonit: { ...this.u.zazvonit, [zoznam]: okruh } })
    this.prehodnot()
  }

  protected override zazvon(): void {
    const caka = Object.entries(this.u.zazvonit)
    if (caka.length === 0 || !this.pripojene) return
    // Server, ktorý zvončeky pozná, sa ohlásil skôr, než poslal zmeny. Tento nie, niet komu povedať.
    if (this.server === undefined) return this.o.docitana() ? this.zapamataj({ zazvonit: {} }) : undefined
    const hotove = caka.filter(([zoznam]) => this.o.odoslany(zoznam))
    const okruhy = new Set(hotove.map(([, okruh]) => okruh))
    for (const okruh of okruhy) if (!this.o.posli({ typ: 'zazvon', okruh })) return
    if (hotove.length > 0) this.zapamataj({ zazvonit: Object.fromEntries(caka.filter((x) => !hotove.includes(x))) })
  }
}
