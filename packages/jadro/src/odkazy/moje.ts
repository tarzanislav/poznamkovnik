// SPDX-License-Identifier: MPL-2.0
//
// Odkazy, ktoré autorovi poslalo toto zariadenie (0005). Odkaz sa zapečatí a uloží skôr, než sa
// pošle; odosiela sa vždy ten istý balík, takže server druhý pokus spozná a neuloží ho dvakrát.

import {
  cestaOdkazov,
  DEN,
  dekodujOdpovede,
  type KlucAutora,
  kodujOdkaz,
  kodujTajomstva,
  LIMITY_ODKAZOV,
  type StavOdpovede,
  type UkonOdkazov,
} from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import type { Prostredie } from '../prostredie'
import { type Cas, type DruhOdkazu, type MojOdkaz, NAJDLHSI_ODKAZ, NAJDLHSIE_UDAJE, type NovyOdkaz } from '../rozhranie'
import { nahodne, parDohody } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import type { Databaza } from '../ulozisko/databaza'
import { Rad } from '../zamok'
import { cistyText, idOdkazu, otvorOdpoved, zapecatOdkaz } from './obsah'

export type SietOdkazov = Pick<Prostredie, 'server' | 'fetch' | 'teraz'>
/** Kde sú odkazy uložené: databáza zariadenia, alebo pamäť, keď sa databáza nedá otvoriť. */
export interface PamatOdkazov {
  citaj(kluc: string): Promise<unknown>
  zapis(kluc: string, hodnota: unknown): Promise<void>
}
export const pamatVDatabaze = (db: Databaza): PamatOdkazov => ({
  citaj: (kluc) => db.citaj(['miestne'], (t) => t.daj('miestne', kluc)),
  zapis: (kluc, hodnota) => db.zapis(['miestne'], (t) => t.uloz('miestne', hodnota, kluc)),
})
export function pamatDocasna(): PamatOdkazov {
  const m = new Map<string, unknown>()
  return { citaj: async (k) => m.get(k), zapis: async (k, h) => void m.set(k, h) }
}

export const posliNaServer = (p: SietOdkazov, ukon: UkonOdkazov, body?: Uint8Array<ArrayBuffer>) =>
  p.fetch(p.server + cestaOdkazov(ukon), { method: 'POST', ...(body === undefined ? {} : { body }) })

interface Riadok {
  readonly tajomstvo: Uint8Array
  /** Tajná časť jednorazového páru, pre ktorý sa zapečatí odpoveď. */
  readonly kx: Uint8Array
  readonly druh: DruhOdkazu
  readonly text: string
  readonly udaje?: string
  readonly vytvorene: Cas
  /** Presne to, čo sa pošle. Po potvrdení serverom sa zahodí. */
  zapecatene?: Uint8Array<ArrayBuffer>
  odoslane?: Cas
  /** Server odkaz už nemá, netreba sa pýtať. */
  koniec?: boolean
  odpoved?: { readonly text: string; readonly prislo: Cas }
  videna?: boolean
}
interface Ulozene {
  readonly odkazy: readonly Riadok[]
  /** Kedy sa smie znova opýtať na odpoveď. */
  readonly pytatOd: Cas
  /** Server odkaz odmietol (plno, limit adresy); dovtedy sa neskúša, ani po reštarte. */
  readonly neskorOd: Cas
}

const KLUC = 'odkazy'
/** O niečo menej než deň, aby sa pýtal každý deň aj ten, kto aplikáciu otvára raz ráno v 7:10 a raz v 7:00. */
const PYTAT_PO = DEN - 4 * 3_600_000
const PO_ODMIETNUTI = 6 * 3_600_000
/** Poistka: odpoveď môže prísť do 90 dní od odkazu a na serveri vydrží ďalších 90. */
const PYTAT_NAJVIAC = 2 * LIMITY_ODKAZOV.drzi
const BEZ_SIETE = [60_000, 5 * 60_000, 15 * 60_000, 3_600_000] as const
/** Koľko sa čaká na odoslanie, kým sa človeku povie, že odíde neskôr. */
const POCKAJ_NA_SIET = 8_000
const DRZ_NAJVIAC = 100

export class MojeOdkazy {
  readonly zoznam = new Hodnota<readonly MojOdkaz[]>([], false)
  #u: Ulozene = { odkazy: [], pytatOd: 0, neskorOd: 0 }
  readonly #rad = new Rad()
  readonly #nacitane: Promise<void>
  #vypnute = false
  #casovac: ReturnType<typeof setTimeout> | undefined
  #neuspechov = 0

  constructor(
    private readonly p: SietOdkazov,
    private readonly pamat: PamatOdkazov,
    private readonly autor: KlucAutora | undefined,
  ) {
    this.#nacitane = pamat.citaj(KLUC).then((h) => {
      if (h !== undefined) this.#u = h as Ulozene
      this.#ukaz()
    })
    this.#nacitane.catch(() => {})
  }

  async posli(novy: NovyOdkaz): Promise<'odoslane' | 'caka'> {
    const { autor } = this
    if (autor === undefined) throw new Chyba('este_nie_je', 'autor zatiaľ nemá kľúč')
    const text = cistyText(novy.text, NAJDLHSI_ODKAZ).trim()
    const udaje = novy.udaje === undefined ? undefined : cistyText(novy.udaje, NAJDLHSIE_UDAJE)
    if (text === '' && novy.druh !== 'pochvala') throw new Chyba('neplatne', 'prázdny odkaz')
    if (novy.text.length > NAJDLHSI_ODKAZ || (novy.udaje?.length ?? 0) > NAJDLHSIE_UDAJE) throw new Chyba('neplatne', 'dlhý odkaz')
    const tajomstvo = nahodne(32)
    const kx = parDohody(nahodne(32))
    const r: Riadok = {
      tajomstvo,
      kx: kx.tajny,
      druh: novy.druh,
      text,
      ...(udaje === undefined ? {} : { udaje }),
      vytvorene: this.p.teraz(),
      zapecatene: zapecatOdkaz(autor.kx, idOdkazu(tajomstvo), { druh: novy.druh, text, ...(udaje === undefined ? {} : { udaje }), odpovedPk: kx.verejny }),
    }
    // Až po uložení sa niečo posiela: pád ani výpadok odkaz nestratí. Nový odkaz sa skúsi, aj keď server predošlý odmietol.
    await this.#zmen((u) => ({ ...u, neskorOd: 0, odkazy: [r, ...u.odkazy].filter((x, i) => i < DRZ_NAJVIAC || x.odoslane === undefined) }))
    await Promise.race([this.teraz(), new Promise((s) => setTimeout(s, POCKAJ_NA_SIET))])
    return this.#najdi(r.tajomstvo)?.odoslane === undefined ? 'caka' : 'odoslane'
  }

  /** Zmizne zo zoznamu v zariadení; čo ešte neodišlo, už neodíde. */
  zmaz(id: string): Promise<void> {
    return this.#zmen((u) => ({ ...u, odkazy: u.odkazy.filter((r) => idOdkazu(r.tajomstvo) !== id) }))
  }

  async oznacVidene(): Promise<void> {
    await this.#nacitane
    if (!this.#u.odkazy.some((r) => r.odpoved !== undefined && !r.videna)) return
    await this.#zmen((u) => ({ ...u, odkazy: u.odkazy.map((r) => (r.odpoved === undefined || r.videna ? r : { ...r, videna: true })) }))
  }

  // ───────── Sieť ─────────

  #bezi: Promise<void> | undefined
  #este = false
  /** Pošle, čo čaká, a ak uplynul deň, opýta sa na odpovede. Bez čakajúcich vecí sa siete nedotkne. */
  teraz(): Promise<void> {
    if (this.#bezi !== undefined) {
      this.#este = true
      return this.#bezi
    }
    this.#bezi = (async () => {
      do {
        this.#este = false
        await this.#krok()
      } while (this.#este && !this.#vypnute)
    })()
      .catch(() => {})
      .finally(() => {
        this.#bezi = undefined
        this.#naplanuj()
      })
    return this.#bezi
  }

  async #krok(): Promise<void> {
    await this.#nacitane
    if (this.autor === undefined || this.#vypnute) return
    try {
      if (this.p.teraz() >= this.#cas(this.#u.neskorOd)) await this.#odosli()
      if (this.#cas(this.#u.pytatOd) <= this.p.teraz()) await this.#opytajSa()
      this.#neuspechov = 0
    } catch {
      // Sieť mlčí, spadla, alebo sa nedalo zapísať; skúsi sa o chvíľu a hneď, keď sa vráti internet.
      this.#neuspechov++
    }
  }

  async #odosli(): Promise<void> {
    for (const r of [...this.#u.odkazy].reverse()) {
      const { zapecatene } = r
      if (zapecatene === undefined || this.#najdi(r.tajomstvo) === undefined || this.#vypnute) continue
      const o = await posliNaServer(this.p, 'odkaz', kodujOdkaz({ id: idOdkazu(r.tajomstvo), zapecatene }))
      if (!o.ok) {
        const neskorOd = this.p.teraz() + PO_ODMIETNUTI
        await this.#zmen((u) => ({ ...u, neskorOd }))
        return
      }
      const cas = this.p.teraz()
      const prvy = !this.#u.odkazy.some((x) => this.#caka(x))
      await this.#zmen((u) => ({
        ...u,
        ...(prvy ? { pytatOd: cas + PYTAT_PO } : {}),
        odkazy: u.odkazy.map((x) => {
          if (x.tajomstvo !== r.tajomstvo) return x
          const { zapecatene: _, ...ostatne } = x
          return { ...ostatne, odoslane: cas }
        }),
      }))
    }
  }

  readonly #caka = (r: Riadok): boolean =>
    r.odoslane !== undefined && r.odpoved === undefined && !r.koniec && this.p.teraz() - r.odoslane < PYTAT_NAJVIAC
  /** Čas z budúcnosti vzdialenejšej než deň znamená, že hodiny zariadenia medzitým cúvli. */
  readonly #cas = (cas: Cas): Cas => (cas > this.p.teraz() + DEN ? 0 : cas)

  async #opytajSa(): Promise<void> {
    const cakaju = this.#u.odkazy.filter(this.#caka)
    if (cakaju.length === 0) return
    for (let i = 0; i < cakaju.length; i += LIMITY_ODKAZOV.tajomstievNaraz) {
      const cast = cakaju.slice(i, i + LIMITY_ODKAZOV.tajomstievNaraz)
      const o = await posliNaServer(this.p, 'odpovede', kodujTajomstva(cast.map((r) => r.tajomstvo)))
      if (!o.ok) break
      const stavy = dekodujOdpovede(new Uint8Array(await o.arrayBuffer()), cast.length)
      const prevzate = await this.#prijmi(new Map(cast.map((r, k) => [r.tajomstvo, stavy[k]!])))
      // Odpoveď je uložená; ak sa potvrdenie stratí, zmaže ju server sám po 90 dňoch.
      if (prevzate.length > 0) await posliNaServer(this.p, 'prevzate', kodujTajomstva(prevzate)).catch(() => {})
    }
    const pytatOd = this.p.teraz() + PYTAT_PO
    await this.#zmen((u) => ({ ...u, pytatOd }))
  }

  async #prijmi(stavy: ReadonlyMap<Uint8Array, StavOdpovede>): Promise<Uint8Array[]> {
    const prevzate: Uint8Array[] = []
    await this.#zmen((u) => ({
      ...u,
      odkazy: u.odkazy.map((r) => {
        const s = stavy.get(r.tajomstvo)
        if (s === undefined || s === 'caka') return r
        if (s === 'niet') return { ...r, koniec: true }
        const text = otvorOdpoved(parDohody(r.kx), idOdkazu(r.tajomstvo), s)
        if (text === undefined) return r
        prevzate.push(r.tajomstvo)
        return { ...r, odpoved: { text, prislo: this.p.teraz() }, videna: false }
      }),
    }))
    return prevzate
  }

  #naplanuj(): void {
    clearTimeout(this.#casovac)
    if (this.#vypnute || this.autor === undefined) return
    const teraz = this.p.teraz()
    const casy: number[] = []
    if (this.#u.odkazy.some((r) => r.zapecatene !== undefined)) casy.push(this.#cas(this.#u.neskorOd))
    if (this.#u.odkazy.some(this.#caka)) casy.push(this.#cas(this.#u.pytatOd))
    if (casy.length === 0) return
    const poChybe = this.#neuspechov === 0 ? 0 : teraz + BEZ_SIETE[Math.min(this.#neuspechov, BEZ_SIETE.length) - 1]!
    this.#casovac = setTimeout(() => void this.teraz(), Math.max(1_000, Math.min(...casy) - teraz, poChybe - teraz))
  }

  vypni(): void {
    this.#vypnute = true
    clearTimeout(this.#casovac)
  }

  // ───────── Uložené ─────────

  #najdi(tajomstvo: Uint8Array): Riadok | undefined {
    return this.#u.odkazy.find((r) => r.tajomstvo === tajomstvo)
  }

  #zmen(f: (u: Ulozene) => Ulozene): Promise<void> {
    return this.#rad.spusti(async () => {
      await this.#nacitane
      if (this.#vypnute) throw new Chyba('zrusene')
      const nove = f(this.#u)
      await this.pamat.zapis(KLUC, nove)
      this.#u = nove
      this.#ukaz()
    })
  }

  #ukaz(): void {
    this.zoznam.nastav(
      this.#u.odkazy.map((r): MojOdkaz => ({
        id: idOdkazu(r.tajomstvo),
        druh: r.druh,
        text: r.text,
        ...(r.udaje === undefined ? {} : { udaje: r.udaje }),
        vytvorene: r.vytvorene,
        ...(r.odoslane === undefined ? {} : { odoslane: r.odoslane }),
        ...(r.odpoved === undefined ? {} : { odpoved: { ...r.odpoved, videna: r.videna === true } }),
      })),
    )
  }
}
