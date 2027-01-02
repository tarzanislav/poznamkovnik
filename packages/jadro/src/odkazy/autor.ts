// SPDX-License-Identifier: MPL-2.0
//
// Odkazy od ľudí v účte autora (0005). Požiadavky podpisuje kľúčom z koreňa účtu nad výzvou servera.
// Prečítané odkazy ostávajú v zariadení, aj keď zo servera zmiznú.

import { DEN, dekodujVyber, type IdHex, kodujPoziadavku, type PoziadavkaAutora, textPoziadavky, type UlozenyOdkaz } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import { type AutorOdkazov, type Cas, type DruhOdkazu, NAJDLHSI_ODKAZ, type OdkazOdCloveka } from '../rozhranie'
import { podpis2 } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import { Rad } from '../zamok'
import type { PamatOdkazov, SietOdkazov } from './moje'
import { posliNaServer } from './moje'
import { cistyText, type KluceAutora, otvorOdkaz, zapecatOdpoved } from './obsah'

interface Riadok {
  readonly id: IdHex
  readonly prislo: Cas
  /** Chýba, ak sa odkaz nedal otvoriť. */
  readonly obsah?: { readonly druh: DruhOdkazu; readonly text: string; readonly udaje?: string; readonly klucOdpovede: Uint8Array }
  precitane?: boolean
  odpovedane?: boolean
  odpoved?: string
  naServeri: boolean
  /** Zmazaný; pamätá sa, kým ho má server, aby sa oneskorený druhý pokus o odoslanie neukázal ako nový. */
  zmazany?: boolean
}
interface Ulozene {
  readonly odkazy: readonly Riadok[]
  readonly naposledy: Cas
}

const SAM_PO = 3_600_000
/** Vybavené sa v zariadení nehromadia donekonečna. */
const VYBAVENE_DRZ = 365 * DEN

export class AutorOdkazovJadra implements AutorOdkazov {
  readonly zoznam = new Hodnota<readonly OdkazOdCloveka[]>([], false)
  #u: Ulozene = { odkazy: [], naposledy: 0 }
  readonly #rad = new Rad()
  readonly #nacitane: Promise<void>
  #casovac: ReturnType<typeof setTimeout> | undefined
  #vypnute = false

  /** `kluc`: meno záznamu v zariadení; každý účet má vlastný. */
  constructor(
    private readonly p: SietOdkazov,
    private readonly pamat: PamatOdkazov,
    private readonly kluce: KluceAutora,
    private readonly kluc: string,
  ) {
    this.#nacitane = pamat.citaj(kluc).then((h) => {
      if (h !== undefined) this.#u = h as Ulozene
      this.#ukaz()
    })
    this.#nacitane.catch(() => {})
  }

  /** Volá sa po štarte a pri návrate do popredia; server sa pýta najviac raz za hodinu. */
  async teraz(): Promise<void> {
    await this.#nacitane
    clearTimeout(this.#casovac)
    if (this.#vypnute) return
    const cas = this.p.teraz()
    if (cas - this.#u.naposledy >= SAM_PO || cas < this.#u.naposledy) await this.obnov().catch(() => {})
    if (!this.#vypnute) this.#casovac = setTimeout(() => void this.teraz(), SAM_PO)
  }

  #obnovuje: Promise<void> | undefined
  obnov(): Promise<void> {
    return (this.#obnovuje ??= this.#obnov().finally(() => (this.#obnovuje = undefined)))
  }
  async #obnov(): Promise<void> {
    await this.#nacitane
    // Nečitateľné sa čítajú zakaždým znova: možno ich vie otvoriť novšia verzia aplikácie.
    let mam = new Set(this.#u.odkazy.filter((r) => r.naServeri && (r.obsah !== undefined || r.zmazany)).map((r) => r.id))
    for (;;) {
      const o = await this.#poziadaj({ ukon: 'vyber', mam: [...mam] })
      if (!o.ok) throw new Chyba('offline', `odkazy: ${o.status}`)
      const server = dekodujVyber(new Uint8Array(await o.arrayBuffer()))
      const nove = server.filter((x) => x.zapecatene !== undefined && !mam.has(x.id))
      await this.#zmen((u) => ({ odkazy: this.#zluc(u.odkazy, server), naposledy: this.p.teraz() }))
      const chybaju = server.filter((x) => x.zapecatene === undefined && !mam.has(x.id))
      if (nove.length === 0 || chybaju.length === 0) break
      mam = new Set(server.filter((x) => !chybaju.includes(x)).map((x) => x.id))
    }
    const znova = this.#u.odkazy.filter((r) => r.zmazany && r.naServeri).map((r) => r.id)
    if (znova.length > 0) await this.#zmazNaServeri(znova)
  }

  #zluc(stare: readonly Riadok[], server: readonly UlozenyOdkaz[]): Riadok[] {
    const naServeri = new Map(server.map((x) => [x.id, x]))
    const starsie = this.p.teraz() - VYBAVENE_DRZ
    const von = stare.flatMap((r): Riadok[] => {
      const s = naServeri.get(r.id)
      if (s === undefined) return r.zmazany || r.obsah === undefined || r.prislo < starsie ? [] : [{ ...r, naServeri: false }]
      naServeri.delete(r.id)
      const obsah = r.obsah ?? (s.zapecatene === undefined ? undefined : otvorOdkaz(this.kluce.pecat, r.id, s.zapecatene))
      return [{ ...r, ...(obsah === undefined ? {} : { obsah }), naServeri: true, odpovedane: s.odpovedane || r.odpovedane === true }]
    })
    for (const s of naServeri.values()) {
      if (s.zapecatene === undefined) continue
      const obsah = otvorOdkaz(this.kluce.pecat, s.id, s.zapecatene)
      von.push({ id: s.id, prislo: s.prislo, ...(obsah === undefined ? {} : { obsah }), naServeri: true, odpovedane: s.odpovedane })
    }
    return von
  }

  async precitaj(id: string): Promise<void> {
    if (!this.#riadok(id).precitane) await this.#uprav([id], { precitane: true })
  }

  async odpovedz(id: string, text: string): Promise<void> {
    const r = this.#riadok(id)
    const cisty = cistyText(text, NAJDLHSI_ODKAZ).trim()
    if (cisty === '' || text.length > NAJDLHSI_ODKAZ || r.obsah === undefined) throw new Chyba('neplatne')
    const o = await this.#poziadaj({ ukon: 'odpovedz', id, zapecatene: zapecatOdpoved(r.obsah.klucOdpovede, id, cisty) })
    if (o.status === 404) {
      await this.#uprav([id], { naServeri: false })
      throw new Chyba('nenajdene', 'odkaz už na serveri nie je')
    }
    if (o.status === 409) throw new Chyba('neplatne', 'odpoveď si už človek prevzal')
    if (!o.ok) throw new Chyba('offline', `odkazy: ${o.status}`)
    await this.#uprav([id], { odpoved: cisty, odpovedane: true, precitane: true })
  }

  async vybav(id: string): Promise<void> {
    if (this.#riadok(id).naServeri) await this.#zmazNaServeri([id])
    await this.#uprav([id], { naServeri: false, precitane: true })
  }

  async zmaz(ids: readonly string[]): Promise<void> {
    const naServeri = ids.filter((id) => this.#riadok(id).naServeri)
    if (naServeri.length > 0) await this.#zmazNaServeri(naServeri)
    // Riadok ostane, kým nasledujúce čítanie nepotvrdí, že ho server naozaj nemá.
    await this.#zmen((u) => ({
      ...u,
      odkazy: u.odkazy.flatMap((r): Riadok[] => (!ids.includes(r.id) ? [r] : r.naServeri ? [{ id: r.id, prislo: r.prislo, naServeri: true, zmazany: true }] : [])),
    }))
  }

  async #zmazNaServeri(ids: readonly IdHex[]): Promise<void> {
    const o = await this.#poziadaj({ ukon: 'zmaz', ids })
    if (!o.ok) throw new Chyba('offline', `odkazy: ${o.status}`)
  }

  async #poziadaj(p: PoziadavkaAutora): Promise<Pick<Response, 'ok' | 'status' | 'arrayBuffer'>> {
    try {
      for (let pokus = 0; ; pokus++) {
        const v = await posliNaServer(this.p, 'vyzva')
        if (!v.ok) return v
        const nonce = new Uint8Array(await v.arrayBuffer())
        const o = await posliNaServer(this.p, 'autor', kodujPoziadavku(nonce, p, podpis2(this.kluce.podpis, textPoziadavky(nonce, p))))
        // Server sa medzitým uspal a výzvu zabudol.
        if (o.status !== 401 || pokus > 0) return o
      }
    } catch (e) {
      throw new Chyba('offline', 'server neodpovedá', { cause: e })
    }
  }

  #riadok(id: string): Riadok {
    const r = this.#u.odkazy.find((x) => x.id === id && !x.zmazany)
    if (r === undefined) throw new Chyba('nenajdene')
    return r
  }
  #uprav(ids: readonly string[], zmena: Partial<Riadok>): Promise<void> {
    return this.#zmen((u) => ({ ...u, odkazy: u.odkazy.map((r) => (ids.includes(r.id) ? { ...r, ...zmena } : r)) }))
  }
  #zmen(f: (u: Ulozene) => Ulozene): Promise<void> {
    return this.#rad.spusti(async () => {
      await this.#nacitane
      if (this.#vypnute) throw new Chyba('zrusene')
      const nove = f(this.#u)
      await this.pamat.zapis(this.kluc, nove)
      this.#u = nove
      this.#ukaz()
    })
  }

  #ukaz(): void {
    const od = (r: Riadok): OdkazOdCloveka => ({
      id: r.id,
      prislo: r.prislo,
      ...(r.obsah === undefined ? {} : { druh: r.obsah.druh, text: r.obsah.text, ...(r.obsah.udaje === undefined ? {} : { udaje: r.obsah.udaje }) }),
      precitane: r.precitane === true,
      odpovedane: r.odpovedane === true,
      ...(r.odpoved === undefined ? {} : { odpoved: r.odpoved }),
      vybavene: !r.naServeri,
    })
    this.zoznam.nastav(this.#u.odkazy.filter((r) => !r.zmazany).map(od).sort((a, b) => b.prislo - a.prislo))
  }

  vypni(): void {
    this.#vypnute = true
    clearTimeout(this.#casovac)
  }
}
