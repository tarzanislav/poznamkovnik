// SPDX-License-Identifier: MPL-2.0
//
// Holý text poznámok a zoznamov uložený v zariadení, aby sa pri prvom hľadaní po otvorení nemusel stavať každý dokument
// Loro (päťsto poznámok je na slabom telefóne šesť sekúnd). Je to len odvodená kópia: kedykoľvek sa dá zahodiť, pri písaní
// sa neprepisuje a na server nejde.
//
// Čo tu musí platiť vždy: starý text sa nesmie nájsť. Text preto platí len k presnej verzii dokumentu, ktorú potvrdil
// server (`odoslane`), a len kým dokument nemá neodoslané zmeny. Každá zmena obsahu, aj zo staršej verzie aplikácie,
// ktorá o týchto textoch nevie, zmení jedno z toho dvoch.

import { type IdHex, rovnakeBajty } from '@poznamkovnik/protokol'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import { pokryva, type Verzia, zBajtov } from '../dokumenty/verzie'
import type { Id } from '../rozhranie'
import { klucTextu, PREDPONA_TEXTU, type RiadokDokumentu } from '../ulozisko/databaza'

/** Zvýš pri každej zmene toho, čo a ako sa do textu vyberá; staré sa zahodia. */
const VERZIA_TEXTU = 1
/** Koľko textov sa zapíše naraz. */
const DAVKA = 50

export interface HolyObsah {
  readonly text: string
  /** `upravene` majú len pripomienky a termíny; pri zozname je čas v hlavičke dokumentu. */
  readonly polozky: readonly { readonly id: Id; readonly nazov: string; readonly text: string; readonly upravene?: number | undefined }[]
}
interface RiadokTextu extends HolyObsah {
  readonly v: number
  readonly priestor: IdHex
  readonly dok: IdHex
  readonly stopa: Uint8Array
}

function jeRiadok(h: unknown): h is RiadokTextu {
  const r = h as Partial<RiadokTextu> | null
  return typeof r === 'object' && r?.v === VERZIA_TEXTU && typeof r.text === 'string' && Array.isArray(r.polozky) && r.stopa instanceof Uint8Array
}

export class UlozeneTexty {
  readonly #cakaju = new Map<string, RiadokTextu>()
  /** Zápis zlyhal (napr. plné zariadenie); do ďalšieho otvorenia sa už neskúša. */
  #vypnute = false

  constructor(
    readonly spravca: SpravcaDokumentov,
    /** Smie sa v dokumente hľadať (hladanie.ts)? */
    readonly vidim: (r: RiadokDokumentu) => boolean,
  ) {}

  /** Verzia, ku ktorej text platí; `undefined`, kým dokument má niečo, čo server ešte nepotvrdil, alebo ho nevidím. */
  #stopa(r: RiadokDokumentu | undefined): Uint8Array | undefined {
    return r === undefined || r.spinavy || r.zmazaneTrvalo || !this.vidim(r) ? undefined : r.odoslane
  }

  /** Všetky platné texty. Čo k ničomu nepatrí (zmazané v staršej verzii), sa zo zariadenia odstráni. */
  async nacitaj(prijmi: (r: RiadokDokumentu, obsah: HolyObsah) => void): Promise<void> {
    const rozsah = IDBKeyRange.bound(PREDPONA_TEXTU, `${PREDPONA_TEXTU}\uffff`)
    const { kluce, riadky } = await this.spravca.db.citaj(['miestne'], async (t) => {
      const [k, r] = await Promise.all([t.kluce('miestne', rozsah), t.vsetky('miestne', rozsah)])
      return { kluce: k, riadky: r }
    })
    const zbytocne: IDBValidKey[] = []
    riadky.forEach((h, i) => {
      const r = jeRiadok(h) ? this.spravca.riadok(h.priestor, h.dok) : undefined
      if (!jeRiadok(h) || r === undefined || r.zmazaneTrvalo) return void zbytocne.push(kluce[i]!)
      const stopa = this.#stopa(r)
      if (stopa !== undefined && rovnakeBajty(stopa, h.stopa)) prijmi(r, h)
    })
    if (zbytocne.length > 0) await this.spravca.db.zapis(['miestne'], (t) => zbytocne.forEach((k) => t.zmaz('miestne', k)))
  }

  /** Zapamätá si text dokumentu vo verzii `verzia`; uloží ho až `uloz`. Vráti, či sa už dá uložiť. */
  odloz({ priestor, dok }: RiadokDokumentu, verzia: Verzia, obsah: () => HolyObsah): boolean {
    const stopa = this.#stopa(this.spravca.riadok(priestor, dok))
    if (this.#vypnute || stopa === undefined) return false
    // Server mohol potvrdiť aj to, čo dokument v tomto zariadení práve nemá; taký text by nebol k tejto verzii.
    const potvrdene = zBajtov(stopa)
    if (!pokryva(verzia, potvrdene) || !pokryva(potvrdene, verzia)) return false
    this.#cakaju.set(klucTextu(priestor, dok), { ...obsah(), v: VERZIA_TEXTU, priestor, dok, stopa: Uint8Array.from(stopa) })
    return true
  }

  /** Uloží odložené texty; bez `vsetko` len keď je ich plná dávka. Neúspech nevadí, texty sa dajú postaviť znova. */
  async uloz(vsetko: boolean): Promise<void> {
    while (this.#cakaju.size >= (vsetko ? 1 : DAVKA)) {
      const davka = [...this.#cakaju].slice(0, DAVKA)
      for (const [k] of davka) this.#cakaju.delete(k)
      try {
        await this.spravca.db.zapis(['miestne'], (t) => {
          for (const [k, r] of davka) {
            // Medzitým sa dokument mohol zmeniť alebo zmazať; zmazanie, ktoré príde neskôr, zmaže aj tento riadok.
            const stopa = this.#stopa(this.spravca.riadok(r.priestor, r.dok))
            if (stopa !== undefined && rovnakeBajty(stopa, r.stopa)) t.uloz('miestne', r, k)
          }
        })
      } catch {
        this.#vypnute = true
        this.#cakaju.clear()
      }
    }
  }
}
